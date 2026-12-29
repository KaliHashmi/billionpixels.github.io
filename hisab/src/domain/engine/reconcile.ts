// Matching journal items and invoice payment status.
import { computeInvoiceTotals } from '../tax';
import {
  AccountingError,
  AppState,
  ID,
  Move,
  MoveLine,
  PaymentState,
  Reconcile,
} from '../types';
import { byId, isZero, newId, round, today } from '../utils';

// ---------------------------------------------------------------------------
// Reconciliation
// ---------------------------------------------------------------------------

export type ReconcileIndex = Map<ID, number>;

// Lookups built once per version of the books. The engine never changes an array in place (every change
// makes new ones), so a lookup cached against an array stays correct for as long as that array exists.
// Without them, showing the status of every invoice searched the whole book once per invoice.
const moveLookups = new WeakMap<Move[], { byId: Map<ID, Move>; reversals: Map<ID, ID[]> }>();
const counterpartLookups = new WeakMap<Reconcile[], Map<ID, ID[]>>();

/** Documents by id, and the reversals made of each document. */
export function moveLookup(moves: Move[]) {
  let found = moveLookups.get(moves);
  if (!found) {
    found = { byId: new Map(), reversals: new Map() };
    for (const m of moves) {
      found.byId.set(m.id, m);
      if (m.reversedEntryId) found.reversals.set(m.reversedEntryId, [...(found.reversals.get(m.reversedEntryId) ?? []), m.id]);
    }
    moveLookups.set(moves, found);
  }
  return found;
}

/** For each document, the documents its journal items are matched with. */
function counterparts(reconciles: Reconcile[]) {
  let found = counterpartLookups.get(reconciles);
  if (!found) {
    found = new Map();
    const add = (from: ID, to: ID) => {
      const list = found!.get(from);
      if (list) list.push(to);
      else found!.set(from, [to]);
    };
    for (const r of reconciles) {
      add(r.debitMoveId, r.creditMoveId);
      add(r.creditMoveId, r.debitMoveId);
    }
    counterpartLookups.set(reconciles, found);
  }
  return found;
}

/** Matched amount per journal item. */
export function buildReconcileIndex(reconciles: Reconcile[]): ReconcileIndex {
  const idx: ReconcileIndex = new Map();
  for (const r of reconciles) {
    idx.set(r.debitLineId, (idx.get(r.debitLineId) ?? 0) + r.amount);
    idx.set(r.creditLineId, (idx.get(r.creditLineId) ?? 0) + r.amount);
  }
  return idx;
}

/** Signed open amount of a journal item (debit positive). */
export function lineResidual(line: MoveLine, idx: ReconcileIndex, decimals = 2): number {
  const balance = line.debit - line.credit;
  const matched = idx.get(line.id) ?? 0;
  return round(balance > 0 ? balance - matched : balance + matched, decimals);
}

export interface OpenItem {
  move: Move;
  line: MoveLine;
  residual: number;
}

/** Posted, not fully reconciled items on reconcilable accounts. */
export function openItems(state: AppState, filter: { accountId?: ID; partnerId?: ID } = {}): OpenItem[] {
  const { decimals } = state.settings;
  const idx = buildReconcileIndex(state.reconciles);
  const reconcilable = new Set(state.accounts.filter((a) => a.reconcile).map((a) => a.id));
  const out: OpenItem[] = [];
  for (const move of state.moves) {
    if (move.state !== 'posted') continue;
    for (const line of move.lines) {
      if (!reconcilable.has(line.accountId)) continue;
      if (filter.accountId && line.accountId !== filter.accountId) continue;
      if (filter.partnerId && line.partnerId !== filter.partnerId) continue;
      const residual = lineResidual(line, idx, decimals);
      if (!isZero(residual, decimals)) out.push({ move, line, residual });
    }
  }
  return out.sort((a, b) => (a.line.dateMaturity ?? a.move.date).localeCompare(b.line.dateMaturity ?? b.move.date));
}

/** @internal shared by the engine modules */
export function findLine(state: AppState, lineId: ID): { move: Move; line: MoveLine } {
  for (const move of state.moves) {
    const line = move.lines.find((l) => l.id === lineId);
    if (line) return { move, line };
  }
  throw new AccountingError('Journal item not found.');
}

/** Match journal items together (debits against credits, oldest first). */
export function reconcileLines(state: AppState, lineIds: ID[], date = today()): AppState {
  const { decimals } = state.settings;
  const idx = buildReconcileIndex(state.reconciles);
  // A line listed twice would be matched twice.
  const items = [...new Set(lineIds)].map((id) => findLine(state, id));
  if (items.some((i) => i.move.state !== 'posted')) throw new AccountingError('Only posted journal items can be reconciled.');
  const accountIds = new Set(items.map((i) => i.line.accountId));
  if (accountIds.size > 1) throw new AccountingError('Journal items must belong to the same account to be reconciled.');
  const account = state.accounts.find((a) => a.id === items[0]?.line.accountId);
  if (account && !account.reconcile) throw new AccountingError(`Account ${account.code} does not allow reconciliation.`);

  const debits = items
    .map((i) => ({ ...i, open: lineResidual(i.line, idx, decimals) }))
    .filter((i) => i.open > 0);
  const credits = items
    .map((i) => ({ ...i, open: -lineResidual(i.line, idx, decimals) }))
    .filter((i) => i.open > 0);
  const created: Reconcile[] = [];
  let di = 0;
  let ci = 0;
  while (di < debits.length && ci < credits.length) {
    const d = debits[di];
    const c = credits[ci];
    const amount = round(Math.min(d.open, c.open), decimals);
    if (amount > 0) {
      created.push({
        id: newId(),
        debitLineId: d.line.id,
        creditLineId: c.line.id,
        debitMoveId: d.move.id,
        creditMoveId: c.move.id,
        amount,
        date,
      });
    }
    d.open = round(d.open - amount, decimals);
    c.open = round(c.open - amount, decimals);
    if (isZero(d.open, decimals)) di++;
    if (isZero(c.open, decimals)) ci++;
  }
  return { ...state, reconciles: [...state.reconciles, ...created] };
}

export function unreconcileMove(state: AppState, moveId: ID): AppState {
  return {
    ...state,
    reconciles: state.reconciles.filter((r) => r.debitMoveId !== moveId && r.creditMoveId !== moveId),
  };
}

export function unreconcilePair(state: AppState, moveA: ID, moveB: ID): AppState {
  return {
    ...state,
    reconciles: state.reconciles.filter(
      (r) => !((r.debitMoveId === moveA && r.creditMoveId === moveB) || (r.debitMoveId === moveB && r.creditMoveId === moveA)),
    ),
  };
}

// ---------------------------------------------------------------------------
// Invoice status
// ---------------------------------------------------------------------------

/** What an issued document is worth: the amount on its receivable or payable lines. */
export function documentTotal(move: Move): number {
  return move.lines.reduce((s, l) => s + (l.kind === 'payment_term' ? l.debit + l.credit : 0), 0);
}

/** What is left of an issued document after its credit notes. A credit note that was itself reversed doesn't count. */
export function remainingAfterCredits(state: AppState, move: Move): number {
  const moves = moveLookup(state.moves);
  const left = (m: Move): number =>
    documentTotal(m) - (moves.reversals.get(m.id) ?? []).map((id) => moves.byId.get(id)!).filter((r) => r.state === 'posted').reduce((s, r) => s + left(r), 0);
  return round(left(move), state.settings.decimals);
}

export interface InvoiceStatus {
  total: number;
  residual: number;
  paymentState: PaymentState;
  overdue: boolean;
}

export function invoiceStatus(state: AppState, move: Move, idx?: ReconcileIndex): InvoiceStatus {
  const { decimals } = state.settings;
  if (move.state !== 'posted') {
    const totals = computeInvoiceTotals(move.invoiceLines, byId(state.taxes), decimals);
    return { total: totals.total, residual: totals.total, paymentState: 'not_paid', overdue: false };
  }
  const index = idx ?? buildReconcileIndex(state.reconciles);
  const termLines = move.lines.filter((l) => l.kind === 'payment_term');
  const total = round(termLines.reduce((s, l) => s + l.debit + l.credit, 0), decimals);
  const residual = round(Math.abs(termLines.reduce((s, l) => s + lineResidual(l, index, decimals), 0)), decimals);
  let paymentState: PaymentState = 'not_paid';
  if (isZero(residual, decimals)) {
    const counterpartMoves = counterparts(state.reconciles).get(move.id) ?? [];
    const moves = moveLookup(state.moves);
    // Credited in part and then paid is "paid"; credited in full, by one credit note or several, is "reversed".
    const credits = (moves.reversals.get(move.id) ?? []).filter((id) => counterpartMoves.includes(id));
    const credited = round(credits.reduce((s, id) => s + documentTotal(moves.byId.get(id)!), 0), decimals);
    if (credits.length && credited >= total) paymentState = 'reversed';
    else {
      // "In payment" while the payment has not been matched with a bank statement yet.
      const st = state.settings;
      const outstanding = new Set([st.outstandingReceiptsAccountId, st.outstandingPaymentsAccountId, st.chequesReceivedAccountId, st.chequesIssuedAccountId, st.cardClearingAccountId]);
      const pending = counterpartMoves.some((mid) => {
        const m = moves.byId.get(mid);
        if (!m || m.origin !== 'payment') return false;
        return m.lines.some((l) => outstanding.has(l.accountId) && !isZero(lineResidual(l, index, decimals), decimals));
      });
      paymentState = pending ? 'in_payment' : 'paid';
    }
  } else if (residual < total) paymentState = 'partial';
  const overdue = !isZero(residual, decimals) && !!move.dueDate && move.dueDate < today();
  return { total, residual, paymentState, overdue };
}
