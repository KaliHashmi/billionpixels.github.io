import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { useBooks, useLookups, useMoney, usePermissions, useStore } from '../../data/store';
import { editPayment, invoiceStatus, PAYMENT_METHOD_LABELS, paymentMatchedMoveIds, registerPayment } from '../../domain/engine';
import { addAttachment } from '../../domain/attachments';
import { PaymentMethod } from '../../domain/types';
import { today } from '../../domain/utils';
import { accountOptions, journalOptions, partnerOptions, taxOptions } from '../../features/entities';
import { Refused } from '../../features/Refused';
import { ScanExpenseBanner } from '../../features/ScanDocument';
import { scanSession, useScanItem } from '../../features/scanSession';
import { useT } from '../../i18n';
import { Button, Card, Row, Screen } from '../../ui/components';
import { DateField, NumberField, Segmented, SelectField, TextField } from '../../ui/fields';
import { colors, space } from '../../ui/theme';

type PartnerType = 'customer' | 'supplier' | 'other';

export default function RegisterPayment() {
  const params = useLocalSearchParams<{ moveId?: string; partnerType?: PartnerType; direction?: 'inbound' | 'outbound'; journalId?: string; editId?: string; scan?: string }>();
  const s = useBooks();
  const lk = useLookups();
  const { runWith, user } = useStore();
  const can = usePermissions();
  const money = useMoney();
  const { t } = useT();
  // A cash expense read from a scanned receipt: the form starts from what was read.
  const scanItem = useScanItem(params.scan);
  const scanned = scanItem?.reading;
  // Editing an existing voucher: the form starts from its current values.
  const editing = params.editId ? s.payments.find((p) => p.id === params.editId) : undefined;
  const matchedNames = editing ? paymentMatchedMoveIds(s, editing).map((id) => s.moves.find((m) => m.id === id)?.name ?? '') : [];
  const editAnalytic = editing ? s.moves.find((m) => m.id === editing.moveId)?.lines.find((l) => l.kind === 'product')?.analyticAccountId : undefined;
  const move = params.moveId ? s.moves.find((m) => m.id === params.moveId) : undefined;
  const st = move ? invoiceStatus(s, move) : undefined;
  const initialType: PartnerType = editing ? editing.partnerType : move ? (move.moveType.startsWith('out') ? 'customer' : 'supplier') : params.partnerType ?? 'customer';
  const defaultDirection = editing
    ? editing.paymentType
    : move
    ? move.moveType === 'out_invoice' || move.moveType === 'in_refund'
      ? 'inbound'
      : 'outbound'
    : params.direction ?? (initialType === 'supplier' ? 'outbound' : 'inbound');
  const journals = journalOptions(s, ['bank', 'cash'], t);
  const [partnerType, setPartnerType] = useState<PartnerType>(initialType);
  const [paymentType, setPaymentType] = useState<'inbound' | 'outbound'>(defaultDirection);
  const [partnerId, setPartnerId] = useState<string | undefined>(editing ? editing.partnerId : move?.partnerId ?? scanned?.vendorId);
  const [journalId, setJournalId] = useState<string | undefined>(
    editing?.journalId ?? params.journalId ?? (initialType === 'other' ? s.journals.find((j) => j.type === 'cash')?.id : undefined) ?? journals[0]?.value,
  );
  const [method, setMethod] = useState<PaymentMethod>(editing?.method ?? 'bank_transfer');
  const [amount, setAmount] = useState(editing?.amount ?? st?.residual ?? scanned?.total ?? scanned?.net ?? 0);
  const [date, setDate] = useState(editing?.date ?? scanned?.date ?? today());
  const [memo, setMemo] = useState(editing ? editing.memo : move ? move.name : scanned ? [scanned.vendorId ? '' : scanned.vendorGuess, scanned.reference].filter(Boolean).join(' · ') : '');
  const [chequeNumber, setChequeNumber] = useState(editing?.chequeNumber ?? '');
  const [chequeBank, setChequeBank] = useState(editing?.chequeBank ?? '');
  const [chequeDate, setChequeDate] = useState(editing?.chequeDate ?? today());
  const [accountId, setAccountId] = useState<string | undefined>(editing?.counterpartAccountId ?? scanItem?.accountId);
  const [taxId, setTaxId] = useState<string | undefined>(editing?.taxId ?? scanned?.taxId);
  const isCash = journalId ? lk.journals.get(journalId)?.type === 'cash' : false;
  const inbound = paymentType === 'inbound';

  const submit = () => {
    if (!journalId) return;
    const input = {
      paymentType,
      partnerType,
      partnerId,
      amount,
      date,
      journalId,
      memo,
      method: isCash ? ('cash' as const) : method,
      chequeNumber,
      chequeBank,
      chequeDate,
      counterpartAccountId: accountId,
      taxId,
      analyticAccountId: editAnalytic,
      moveIds: move ? [move.id] : undefined,
    };
    if (editing) {
      if (runWith((x) => ({ state: editPayment(x, editing.id, input).state, value: true }), { requires: 'admin', audit: { action: 'Edited voucher', ref: editing.name } })) router.back();
      return;
    }
    const id = runWith((x) => {
      const r = registerPayment(x, input);
      // The scanned receipt is kept with the voucher.
      const next = scanItem?.preview ? addAttachment(r.state, { ownerId: r.payment.id, dataUri: scanItem.preview, createdBy: user?.name }) : r.state;
      return { state: next, value: r.payment.id };
    });
    if (id && scanItem) scanSession.update(scanItem.id, { targetId: id });
    if (id) router.replace({ pathname: '/payments/[id]', params: { id } });
  };

  const methods: PaymentMethod[] = inbound ? ['bank_transfer', 'cheque', 'card'] : ['bank_transfer', 'cheque'];
  const title = editing ? t('Edit {name}', { name: editing.name }) : t(inbound ? 'Receipt Voucher' : 'Payment Voucher');

  if (!can.create) return <Refused title={title} reason="Read-only access" />;
  if (params.editId && !can.change) return <Refused title={title} />;
  if (params.editId && editing?.state !== 'posted') return <Text style={{ padding: 20 }}>{t('This payment can no longer be edited.')}</Text>;

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      {move && st && (
        <Card>
          <Text style={{ fontWeight: '700', fontSize: 16 }}>{move.name}</Text>
          <Row label={t('Total')} value={money(st.total)} />
          <Row label={t('Amount Due')} value={money(st.residual)} bold />
        </Card>
      )}
      {scanItem && !editing && <ScanExpenseBanner item={scanItem} />}
      {editing && (
        <Card>
          <Text style={{ fontWeight: '700', fontSize: 16 }}>{editing.name}</Text>
          <Text style={{ color: colors.muted, marginTop: 4 }}>
            {matchedNames.length
              ? t('It keeps its number and stays matched with {names}.', { names: matchedNames.join(', ') })
              : t('It keeps its number.')}
          </Text>
        </Card>
      )}
      <Card>
        {!move && (
          <>
            {!editing && (
              <Segmented
                label={t('Type')}
                value={paymentType}
                onChange={setPaymentType}
                options={[
                  { value: 'inbound', label: t('Receive Money') },
                  { value: 'outbound', label: t('Pay Money') },
                ]}
              />
            )}
            <Segmented
              label={t(inbound ? 'Received from' : 'Paid to')}
              value={partnerType}
              onChange={(v) => {
                setPartnerType(v);
                setPartnerId(undefined);
              }}
              options={[
                { value: 'customer', label: t('Customer') },
                { value: 'supplier', label: t('Vendor') },
                { value: 'other', label: t(inbound ? 'Other Income' : 'Expense') },
              ]}
            />
          </>
        )}
        {partnerType !== 'other' ? (
          <SelectField label={t(partnerType === 'customer' ? 'Customer' : 'Vendor')} value={partnerId} editable={!move} options={partnerOptions(s, partnerType)} onChange={setPartnerId} />
        ) : (
          <>
            <SelectField
              label={t(inbound ? 'Income Account' : 'Expense Account')}
              required
              value={accountId}
              options={accountOptions(s, (a) => a.type !== 'asset_cash' && a.type !== 'asset_receivable' && a.type !== 'liability_payable', t)}
              onChange={setAccountId}
            />
            <SelectField label={t('VAT (amount is VAT-inclusive)')} value={taxId} options={taxOptions(s, inbound ? 'sale' : 'purchase', t)} onChange={setTaxId} />
            <SelectField label={t('Partner (optional)')} value={partnerId} options={partnerOptions(s)} onChange={setPartnerId} />
          </>
        )}
        <SelectField label={t('Bank / Cash')} value={journalId} required options={journals} onChange={setJournalId} />
        {!isCash && (
          <Segmented label={t('Payment Method')} value={methods.includes(method) ? method : 'bank_transfer'} onChange={setMethod} options={methods.map((m) => ({ value: m, label: t(PAYMENT_METHOD_LABELS[m]) }))} />
        )}
        {!isCash && method === 'cheque' && (
          <>
            <TextField label={t('Cheque Number')} value={chequeNumber} onChange={setChequeNumber} required keyboardType="number-pad" />
            <TextField label={t('Bank Name')} value={chequeBank} onChange={setChequeBank} />
            <DateField label={t('Cheque Date')} value={chequeDate} onChange={setChequeDate} />
          </>
        )}
        <NumberField label={t('Amount')} value={amount} onChange={setAmount} required />
        <DateField label={t('Date')} value={date} onChange={setDate} />
        <TextField label={t('Description')} value={memo} onChange={setMemo} />
        {move && st && amount < st.residual && amount > 0 && (
          <Text style={{ color: colors.muted, marginBottom: space.md }}>{t('Partial payment: {amount} will remain due.', { amount: money(st.residual - amount) })}</Text>
        )}
        {!isCash && method === 'cheque' && (
          <Text style={{ color: colors.muted, marginBottom: space.md }}>{t('The cheque stays pending until it clears (bank reconciliation or "Mark as cleared").')}</Text>
        )}
        <Button title={t(editing ? 'Save Changes' : 'Confirm')} icon="checkmark" onPress={submit} />
      </Card>
    </Screen>
  );
}
