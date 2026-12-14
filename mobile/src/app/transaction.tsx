import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '@/store';
import { deleteTransaction, saveTransaction } from '@/store/actions';
import { CATEGORY_COLORS, EXPENSE_CATEGORIES, INCOME_CATEGORIES, formatDate, startOfDay } from '@/lib/format';
import { useTheme } from '@/theme';
import { Button, Chip, Input, Muted } from '@/components/ui';
import type { TxType } from '@/types';

const DAY = 86_400_000;

/** Modal used for both "add" (no id) and "edit" (?id=...). */
export default function TransactionScreen() {
  const t = useTheme();
  const dispatch = useAppDispatch();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useAppSelector((s) => (id ? s.data.transactions.find((tx) => tx.id === id) : undefined));

  const [type, setType] = useState<TxType>(existing?.type ?? 'expense');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [category, setCategory] = useState(existing?.category ?? EXPENSE_CATEGORIES[0]);
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(existing?.date ?? Date.now());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // If the record was deleted on another device while this screen was open, close it.
  useEffect(() => {
    if (id && !existing) router.back();
  }, [id, existing]);

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const isToday = startOfDay(date) === startOfDay(Date.now());

  function switchType(next: TxType) {
    setType(next);
    setCategory(next === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
  }

  async function save() {
    const value = Number(amount.replace(/,/g, ''));
    if (!value || value <= 0) return setError('Enter an amount greater than 0');
    setSaving(true);
    try {
      // Saved to SQLite instantly; synced to the server in the background.
      await dispatch(saveTransaction({ type, amount: value, category, note: note.trim(), date }, id));
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
      setSaving(false);
    }
  }

  function remove() {
    if (!id) return;
    Alert.alert('Delete transaction?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        // The effect above closes the screen once the record disappears from the store.
        onPress: () => void dispatch(deleteTransaction(id)),
      },
    ]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: id ? 'Edit transaction' : 'Add transaction',
          headerRight: id
            ? () => (
                <Pressable onPress={remove} hitSlop={10} accessibilityLabel="Delete transaction">
                  <Ionicons name="trash-outline" size={22} color={t.expense} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={[styles.segment, { backgroundColor: t.card, borderColor: t.border }]}>
          {(['expense', 'income'] as const).map((k) => {
            const active = type === k;
            const color = k === 'expense' ? t.expense : t.income;
            return (
              <Pressable key={k} onPress={() => switchType(k)} style={[styles.segmentItem, active && { backgroundColor: color }]}>
                <Text style={{ color: active ? '#fff' : t.text, fontWeight: '700' }}>{k === 'expense' ? 'Expense' : 'Income'}</Text>
              </Pressable>
            );
          })}
        </View>

        <Input
          label="Amount (₹)"
          value={amount}
          onChangeText={(v) => { setAmount(v); setError(''); }}
          keyboardType="decimal-pad"
          placeholder="0"
          autoFocus={!id}
          style={{ fontSize: 28, fontWeight: '700' }}
          error={error}
        />

        <View style={{ gap: 8 }}>
          <Muted>Category</Muted>
          <View style={styles.wrap}>
            {categories.map((c) => (
              <Chip key={c} label={c} active={category === c} onPress={() => setCategory(c)} color={CATEGORY_COLORS[c]} />
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Muted>Date</Muted>
          <View style={[styles.dateRow, { backgroundColor: t.card, borderColor: t.border }]}>
            <Pressable onPress={() => setDate((d) => d - DAY)} hitSlop={10} accessibilityLabel="Previous day">
              <Ionicons name="chevron-back" size={22} color={t.text} />
            </Pressable>
            <Text style={{ color: t.text, fontWeight: '600' }}>{isToday ? 'Today' : formatDate(date)}</Text>
            <Pressable onPress={() => !isToday && setDate((d) => d + DAY)} hitSlop={10} accessibilityLabel="Next day" disabled={isToday}>
              <Ionicons name="chevron-forward" size={22} color={isToday ? t.border : t.text} />
            </Pressable>
          </View>
        </View>

        <Input label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. Lunch with team" maxLength={200} />

        <Button title={id ? 'Save changes' : 'Add transaction'} onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 18 },
  segment: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, padding: 4 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 12, padding: 14 },
});
