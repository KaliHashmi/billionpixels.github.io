import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useBooks, useLookups, useMoney, usePermissions, useStore } from '../../data/store';
import { bounceCheque, cancelPayment, chequeStatus, clearCheque, PAYMENT_METHOD_LABELS, unclearCheque } from '../../domain/engine';
import { today } from '../../domain/utils';
import { ReceiptPhotos } from '../../features/ReceiptPhotos';
import { useT } from '../../i18n';
import { voucherHtml } from '../../services/documents';
import { printHtml, sharePdf } from '../../services/files';
import { Badge, Button, ButtonRow, Card, ListItem, RecordActions, Row, Screen, SectionTitle, textSide } from '../../ui/components';
import { confirm, notify } from '../../ui/dialog';
import { DateField } from '../../ui/fields';
import { colors, space } from '../../ui/theme';

const CHEQUE_LABELS = { pending: 'Pending Clearance', cleared: 'Cleared', bounced: 'Bounced', cancelled: 'Cancelled' };

export default function PaymentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useBooks();
  const { run } = useStore();
  const can = usePermissions();
  const lk = useLookups();
  const money = useMoney();
  const { t, fmtDate, rtl } = useT();
  const [clearDate, setClearDate] = useState(today());
  const p = s.payments.find((x) => x.id === id);
  if (!p) return null;
  const move = s.moves.find((m) => m.id === p.moveId);
  const matched = s.reconciles
    .filter((r) => r.debitMoveId === p.moveId || r.creditMoveId === p.moveId)
    .map((r) => ({ r, other: s.moves.find((m) => m.id === (r.debitMoveId === p.moveId ? r.creditMoveId : r.debitMoveId)) }));
  const inbound = p.paymentType === 'inbound';
  const cheque = p.method === 'cheque' ? chequeStatus(s, p) : undefined;
  const voucher = () => voucherHtml(s, p);
  // Vouchers are part of the books: cancelling keeps the voucher (marked CANCELLED) and undoes its effect.
  const cancel = async () => {
    const ok = await confirm(
      t('Cancel Voucher'),
      t('Cancel {name}? It stays in the books marked CANCELLED, its journal entry no longer counts, and the invoices it paid become due again.', { name: p.name }),
      t('Cancel Voucher'),
      true,
    );
    if (ok) run((x) => cancelPayment(x, p.id), { requires: 'admin', audit: { action: 'Cancelled voucher', ref: p.name } });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t(inbound ? 'Receipt Voucher' : 'Payment Voucher') }} />
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: space.sm }}>
          <Text style={[{ fontSize: 20, fontWeight: '800', color: colors.text, flexGrow: 1, flexShrink: 1 }, textSide(rtl)]}>{p.name}</Text>
          <Badge label={t(p.state === 'cancel' ? (p.bounced ? 'Bounced' : 'Cancelled') : 'Posted')} tone={p.state === 'cancel' ? 'cancel' : 'posted'} />
        </View>
        <Row label={t('Type')} value={t(inbound ? 'Receive Money' : 'Pay Money')} />
        <Row label={t(inbound ? 'Received from' : 'Paid to')} value={p.partnerId ? lk.partners.get(p.partnerId)?.name : p.counterpartAccountId ? t(lk.accounts.get(p.counterpartAccountId)?.name ?? '') : '—'} />
        <Row label={t('Amount')} value={money(p.amount)} bold />
        <Row label={t('Date')} value={fmtDate(p.date)} />
        <Row label={t('Bank / Cash')} value={t(lk.journals.get(p.journalId)?.name ?? '')} />
        <Row label={t('Payment Method')} value={t(PAYMENT_METHOD_LABELS[p.method])} />
        {p.method === 'cheque' && (
          <>
            <Row label={t('Cheque Number')} value={p.chequeNumber} />
            {!!p.chequeBank && <Row label={t('Bank Name')} value={p.chequeBank} />}
            <Row label={t('Cheque Date')} value={fmtDate(p.chequeDate)} />
            <Row label={t('Cheque Status')} value={t(CHEQUE_LABELS[cheque!])} valueStyle={{ color: cheque === 'cleared' ? colors.success : cheque === 'pending' ? colors.warning : colors.danger, fontWeight: '700' }} />
          </>
        )}
        <Row label={t('Description')} value={p.memo || '—'} />
        <RecordActions
          danger={p.state === 'posted' && can.change ? <Button small variant="dangerQuiet" title={t('Cancel Voucher')} icon="close-circle-outline" onPress={cancel} /> : undefined}
        >
          <Button small variant="secondary" title={t('Voucher PDF')} icon="share-outline" onPress={() => sharePdf(voucher(), p.name.replace(/\//g, '-')).catch((e) => notify(t('Could not share'), String(e)))} />
          <Button small variant="secondary" title={t('Print')} icon="print-outline" onPress={() => printHtml(voucher(), p.name.replace(/\//g, '-')).catch((e) => notify(t('Could not print'), String(e)))} />
          {move && <Button small variant="secondary" title={t('Journal Entry')} icon="journal-outline" onPress={() => router.push({ pathname: '/moves/[id]', params: { id: move.id } })} />}
          {p.state === 'posted' && can.change && (
            <Button small variant="secondary" title={t('Edit')} icon="create-outline" onPress={() => router.push({ pathname: '/payments/new', params: { editId: p.id } })} />
          )}
        </RecordActions>
      </Card>

      {cheque === 'pending' && can.create && (
        <Card>
          <SectionTitle>{t('Cheque Clearance')}</SectionTitle>
          <Text style={{ color: colors.muted, marginVertical: 8 }}>{t('Use this only if you do not reconcile bank statements; otherwise match the cheque in Bank Reconciliation.')}</Text>
          <DateField label={t('Clearing Date')} value={clearDate} onChange={setClearDate} />
          <ButtonRow>
            <Button small title={t('Mark as Cleared')} icon="checkmark-done" onPress={() => run((x) => clearCheque(x, p.id, clearDate))} />
            {can.change && <Button
              small
              variant="danger"
              title={t('Bounced / Returned')}
              icon="close-circle-outline"
              onPress={async () => {
                if (await confirm(t('Bounced cheque'), t('The cheque is cancelled and the related invoices become due again.'), t('Confirm'), true)) run((x) => bounceCheque(x, p.id), { requires: 'admin' });
              }}
            />}
          </ButtonRow>
        </Card>
      )}
      {cheque === 'cleared' && p.clearingMoveId && can.change && (
        <Button small variant="secondary" title={t('Undo Clearance')} icon="arrow-undo-outline" onPress={() => run((x) => unclearCheque(x, p.id), { requires: 'admin' })} />
      )}
      {p.partnerType !== 'other' && (
        <>
          <SectionTitle>{t('Reconciled with')}</SectionTitle>
          {matched.length === 0 && <Text style={{ color: colors.muted }}>{t('Not matched with any document yet.')}</Text>}
          {matched.map(({ r, other }) => (
            <ListItem key={r.id} title={other?.name ?? ''} subtitle={fmtDate(r.date)} right={money(r.amount)} onPress={() => other && router.push({ pathname: '/moves/[id]', params: { id: other.id } })} />
          ))}
        </>
      )}
      <ReceiptPhotos ownerId={p.id} docName={p.name} />
    </Screen>
  );
}
