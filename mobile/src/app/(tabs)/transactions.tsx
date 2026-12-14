import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '@/store';
import { deleteTransaction, syncNow } from '@/store/actions';
import { useMonthSummary } from '@/store/summary';
import { formatMoney, relativeDay, startOfDay } from '@/lib/format';
import { useTheme } from '@/theme';
import { Chip, Empty, Input } from '@/components/ui';
import { MonthSwitcher, currentMonth } from '@/components/MonthSwitcher';
import { TransactionRow } from '@/components/TransactionRow';
import { SyncBanner } from '@/components/SyncBanner';
import type { Transaction, TxType } from '@/types';

type Filter = 'all' | TxType;

export default function TransactionsScreen() {
  const t = useTheme();
  const dispatch = useAppDispatch();
  const syncing = useAppSelector((s) => s.sync.status === 'syncing');
  const [{ year, month }, setMonth] = useState(currentMonth);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search); // keeps typing smooth on big lists
  const { transactions } = useMonthSummary(year, month);

  // Filter, then group by day for the SectionList.
  const sections = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const filtered = transactions.filter(
      (tx) =>
        (filter === 'all' || tx.type === filter) &&
        (!q || tx.note.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q)),
    );
    const groups = new Map<number, Transaction[]>();
    for (const tx of filtered) {
      const day = startOfDay(tx.date);
      groups.set(day, [...(groups.get(day) ?? []), tx]);
    }
    return [...groups.entries()].map(([day, data]) => ({
      title: relativeDay(day),
      net: data.reduce((n, tx) => n + (tx.type === 'income' ? tx.amount : -tx.amount), 0),
      data,
    }));
  }, [transactions, filter, deferredSearch]);

  const onPress = useCallback((tx: Transaction) => router.push({ pathname: '/transaction', params: { id: tx.id } }), []);
  const onLongPress = useCallback(
    (tx: Transaction) =>
      Alert.alert(tx.note || tx.category, formatMoney(tx.amount), [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Edit', onPress: () => onPress(tx) },
        { text: 'Delete', style: 'destructive', onPress: () => dispatch(deleteTransaction(tx.id)) },
      ]),
    [dispatch, onPress],
  );

  return (
    <View style={{ flex: 1 }}>
      <SyncBanner />
      <View style={[styles.header, { borderBottomColor: t.border }]}>
        <MonthSwitcher year={year} month={month} onChange={(y, m) => setMonth({ year: y, month: m })} />
        <Input placeholder="Search notes or categories" value={search} onChangeText={setSearch} clearButtonMode="while-editing" />
        <View style={styles.chips}>
          <Chip label="All" active={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label="Expenses" active={filter === 'expense'} onPress={() => setFilter('expense')} color={t.expense} />
          <Chip label="Income" active={filter === 'income'} onPress={() => setFilter('income')} color={t.income} />
        </View>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <TransactionRow item={item} onPress={onPress} onLongPress={onLongPress} />}
        renderSectionHeader={({ section }) => (
          <View style={[styles.sectionHeader, { backgroundColor: t.bg }]}>
            <Text style={{ color: t.muted, fontWeight: '700' }}>{section.title}</Text>
            <Text style={{ color: section.net >= 0 ? t.income : t.expense, fontWeight: '600' }}>
              {section.net >= 0 ? '+' : '−'}{formatMoney(Math.abs(section.net))}
            </Text>
          </View>
        )}
        stickySectionHeadersEnabled
        ListEmptyComponent={<Empty text={search || filter !== 'all' ? 'Nothing matches your filters.' : 'No transactions this month.'} />}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => dispatch(syncNow())} tintColor={t.primary} />}
        contentContainerStyle={{ paddingBottom: 100 }}
        initialNumToRender={15}
        windowSize={10}
        removeClippedSubviews
      />

      <Pressable style={[styles.fab, { backgroundColor: t.primary }]} onPress={() => router.push('/transaction')} accessibilityLabel="Add transaction">
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>
      <Text style={[styles.hint, { color: t.muted }]}>Tip: long-press a row to delete</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { padding: 16, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  chips: { flexDirection: 'row', gap: 8 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  fab: {
    position: 'absolute', right: 20, bottom: 28, width: 60, height: 60, borderRadius: 30,
    alignItems: 'center', justifyContent: 'center', elevation: 6,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
  },
  hint: { position: 'absolute', left: 16, bottom: 8, fontSize: 11 },
});
