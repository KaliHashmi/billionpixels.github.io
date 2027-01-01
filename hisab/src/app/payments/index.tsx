import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useBooks, useLookups, useMoney, usePermissions } from '../../data/store';
import { PAYMENT_METHOD_LABELS } from '../../domain/engine';
import { useT } from '../../i18n';
import { Badge, EmptyState, Fab, ListItem, SearchBar } from '../../ui/components';
import { colors, space } from '../../ui/theme';
import { matchesSearch } from '../../ui/search';

export default function PaymentsList() {
  const { partnerType = 'customer' } = useLocalSearchParams<{ partnerType?: 'customer' | 'supplier' }>();
  const s = useBooks();
  const can = usePermissions();
  const { partners } = useLookups();
  const money = useMoney();
  const { t, fmtDate } = useT();
  const [q, setQ] = useState('');
  const rows = useMemo(
    () => s.payments.filter((p) => p.partnerType === partnerType).sort((a, b) => b.date.localeCompare(a.date) || b.name.localeCompare(a.name)),
    [s.payments, partnerType],
  );
  const visible = rows.filter((p) => matchesSearch(q, p.name, p.memo, p.chequeNumber, p.partnerId && partners.get(p.partnerId)?.name));
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: t(partnerType === 'customer' ? 'Customer Receipts' : 'Supplier Payments') }} />
      <View style={{ padding: space.md }}>
        <SearchBar value={q} onChangeText={setQ} />
      </View>
      <FlatList
        data={visible}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingBottom: 100 }}
        ListEmptyComponent={<EmptyState icon="cash-outline" title={t('No payments yet')} />}
        renderItem={({ item: p }) => (
          <ListItem
            title={(p.partnerId && partners.get(p.partnerId)?.name) || p.name}
            number={p.name}
            subtitle={fmtDate(p.date)}
            note={[t(PAYMENT_METHOD_LABELS[p.method]), p.chequeNumber ? `#${p.chequeNumber}` : ''].filter(Boolean).join(' · ')}
            right={`${p.paymentType === 'inbound' ? '+' : '-'}${money(p.amount)}`}
            badge={p.state === 'cancel' ? <Badge label={t(p.bounced ? 'Bounced' : 'Cancelled')} tone="cancel" /> : undefined}
            onPress={() => router.push({ pathname: '/payments/[id]', params: { id: p.id } })}
          />
        )}
      />
      {can.create && <Fab onPress={() => router.push({ pathname: '/payments/new', params: { partnerType } })} />}
    </View>
  );
}
