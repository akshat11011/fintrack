import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_COLORS, CATEGORY_ICONS, formatMoney } from '../lib/format';
import { useTheme } from '../theme';
import type { Transaction } from '../types';

export const ROW_HEIGHT = 68;

interface Props {
  item: Transaction;
  onPress: (t: Transaction) => void;
  onLongPress?: (t: Transaction) => void;
}

/** memo: in a long FlatList, rows only re-render when their own transaction changes. */
function TransactionRowBase({ item, onPress, onLongPress }: Props) {
  const t = useTheme();
  const color = CATEGORY_COLORS[item.category] ?? '#94a3b8';
  const isExpense = item.type === 'expense';
  return (
    <Pressable
      onPress={() => onPress(item)}
      onLongPress={() => onLongPress?.(item)}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? t.border : 'transparent' }]}
      accessibilityLabel={`${item.category} ${isExpense ? 'expense' : 'income'} ${formatMoney(item.amount)}`}
    >
      <View style={[styles.icon, { backgroundColor: `${color}22` }]}>
        <Ionicons name={(CATEGORY_ICONS[item.category] ?? 'ellipse') as keyof typeof Ionicons.glyphMap} size={20} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: t.text }]} numberOfLines={1}>{item.note || item.category}</Text>
        <Text style={{ color: t.muted, fontSize: 12 }}>{item.category}</Text>
      </View>
      <Text style={[styles.amount, { color: isExpense ? t.expense : t.income }]}>
        {isExpense ? '−' : '+'}{formatMoney(item.amount)}
      </Text>
    </Pressable>
  );
}

export const TransactionRow = memo(TransactionRowBase);

const styles = StyleSheet.create({
  row: { height: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '600' },
  amount: { fontSize: 15, fontWeight: '700' },
});
