import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '@/store';
import { syncNow } from '@/store/actions';
import { useMonthSummary } from '@/store/summary';
import { formatMoney } from '@/lib/format';
import { useTheme } from '@/theme';
import { Card, Empty, Title } from '@/components/ui';
import { BudgetBar, DailyBars, Donut } from '@/components/charts';
import { MonthSwitcher, currentMonth } from '@/components/MonthSwitcher';
import { TransactionRow } from '@/components/TransactionRow';
import { SyncBanner } from '@/components/SyncBanner';
import type { Transaction } from '@/types';

export default function HomeScreen() {
  const t = useTheme();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const syncing = useAppSelector((s) => s.sync.status === 'syncing');
  const [{ year, month }, setMonth] = useState(currentMonth);
  const summary = useMonthSummary(year, month);

  const openTx = useCallback((tx: Transaction) => router.push({ pathname: '/transaction', params: { id: tx.id } }), []);

  return (
    <View style={{ flex: 1 }}>
      <SyncBanner />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => dispatch(syncNow())} tintColor={t.primary} />}
      >
        <Text style={[styles.hello, { color: t.text }]}>Hi {user?.name.split(' ')[0]} 👋</Text>
        <MonthSwitcher year={year} month={month} onChange={(y, m) => setMonth({ year: y, month: m })} />

        <View style={[styles.balance, { backgroundColor: t.primary }]}>
          <Text style={styles.balanceLabel}>Balance this month</Text>
          <Text style={styles.balanceValue}>{formatMoney(summary.balance)}</Text>
          <View style={styles.balanceRow}>
            <Stat icon="arrow-down-circle" label="Income" value={summary.income} />
            <Stat icon="arrow-up-circle" label="Expenses" value={summary.expense} />
          </View>
        </View>

        <Card>
          <Title>Daily cash flow</Title>
          {summary.transactions.length ? <DailyBars data={summary.daily} /> : <Empty text="No transactions this month yet." />}
        </Card>

        <Card>
          <Title>Where your money went</Title>
          {summary.byCategory.length ? (
            <Donut data={summary.byCategory} total={summary.expense} />
          ) : (
            <Empty icon="pie-chart-outline" text="No expenses this month." />
          )}
        </Card>

        {summary.budgets.length > 0 && (
          <Card style={{ gap: 14 }}>
            <Title>Budgets</Title>
            {summary.budgets.map((b) => <BudgetBar key={b.id} {...b} />)}
          </Card>
        )}

        <Card style={{ paddingHorizontal: 0 }}>
          <View style={{ paddingHorizontal: 16 }}><Title>Recent</Title></View>
          {summary.transactions.length ? (
            summary.transactions.slice(0, 5).map((tx) => <TransactionRow key={tx.id} item={tx} onPress={openTx} />)
          ) : (
            <Empty text="Tap + to add your first transaction." />
          )}
        </Card>
      </ScrollView>

      <Pressable
        style={[styles.fab, { backgroundColor: t.primary }]}
        onPress={() => router.push('/transaction')}
        accessibilityLabel="Add transaction"
      >
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>
    </View>
  );
}

function Stat({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
      <Ionicons name={icon} size={26} color="#ffffffcc" />
      <View>
        <Text style={styles.balanceLabel}>{label}</Text>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{formatMoney(value)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16, paddingBottom: 100 },
  hello: { fontSize: 22, fontWeight: '700' },
  balance: { borderRadius: 20, padding: 20, gap: 6 },
  balanceLabel: { color: '#ffffffcc', fontSize: 13 },
  balanceValue: { color: '#fff', fontSize: 32, fontWeight: '800' },
  balanceRow: { flexDirection: 'row', marginTop: 12, gap: 12 },
  fab: {
    position: 'absolute', right: 20, bottom: 20, width: 60, height: 60, borderRadius: 30,
    alignItems: 'center', justifyContent: 'center', elevation: 6,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
  },
});
