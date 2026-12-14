import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch } from '@/store';
import { deleteBudget, saveBudget } from '@/store/actions';
import { useMonthSummary } from '@/store/summary';
import { EXPENSE_CATEGORIES, monthLabel } from '@/lib/format';
import { useTheme } from '@/theme';
import { Button, Card, Chip, Empty, Input, Muted, Title } from '@/components/ui';
import { BudgetBar } from '@/components/charts';
import { SyncBanner } from '@/components/SyncBanner';

export default function BudgetsScreen() {
  const t = useTheme();
  const dispatch = useAppDispatch();
  const now = new Date();
  const { budgets } = useMonthSummary(now.getFullYear(), now.getMonth());

  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [limit, setLimit] = useState('');
  const [error, setError] = useState('');

  const unused = EXPENSE_CATEGORIES.filter((c) => !budgets.some((b) => b.category === c));
  const selected = category ?? unused[0];

  function startEdit(id: string, cat: string, current: number) {
    setEditingId(id);
    setCategory(cat);
    setLimit(String(current));
    setError('');
  }

  function reset() {
    setEditingId(null);
    setCategory(null);
    setLimit('');
    setError('');
  }

  async function submit() {
    const value = Number(limit.replace(/,/g, ''));
    if (!selected) return setError('Pick a category');
    if (!value || value <= 0) return setError('Enter a limit greater than 0');
    try {
      await dispatch(saveBudget(selected, value, editingId ?? undefined));
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
    }
  }

  function confirmDelete(id: string, cat: string) {
    Alert.alert('Delete budget', `Remove the ${cat} budget?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => dispatch(deleteBudget(id)) },
    ]);
  }

  const chipOptions = editingId ? [selected] : unused;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SyncBanner />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Muted>Monthly limits for {monthLabel(now.getFullYear(), now.getMonth())}. You'll get a notification at 80% and 100%.</Muted>

        {(unused.length > 0 || editingId) && (
          <Card style={{ gap: 12 }}>
            <Title>{editingId ? 'Edit budget' : 'New budget'}</Title>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {chipOptions.map((c) => (
                <Chip key={c} label={c} active={c === selected} onPress={() => !editingId && setCategory(c)} />
              ))}
            </ScrollView>
            <Input placeholder="Monthly limit (₹)" keyboardType="decimal-pad" value={limit} onChangeText={setLimit} error={error} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {editingId && <Button title="Cancel" variant="ghost" onPress={reset} style={{ flex: 1 }} />}
              <Button title={editingId ? 'Save' : 'Add budget'} onPress={submit} style={{ flex: 1 }} />
            </View>
          </Card>
        )}

        <Card style={{ gap: 18 }}>
          <Title>Your budgets</Title>
          {budgets.length === 0 && <Empty icon="wallet-outline" text="No budgets yet." />}
          {budgets.map((b) => (
            <View key={b.id} style={styles.row}>
              <View style={{ flex: 1 }}><BudgetBar {...b} /></View>
              <Pressable onPress={() => startEdit(b.id, b.category, b.limit)} hitSlop={8} accessibilityLabel={`Edit ${b.category} budget`}>
                <Ionicons name="create-outline" size={20} color={t.muted} />
              </Pressable>
              <Pressable onPress={() => confirmDelete(b.id, b.category)} hitSlop={8} accessibilityLabel={`Delete ${b.category} budget`}>
                <Ionicons name="trash-outline" size={20} color={t.expense} />
              </Pressable>
            </View>
          ))}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
