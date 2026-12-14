import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { monthLabel } from '../lib/format';
import { useTheme } from '../theme';

interface Props {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
}

export function MonthSwitcher({ year, month, onChange }: Props) {
  const t = useTheme();
  const shift = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    onChange(d.getFullYear(), d.getMonth());
  };
  return (
    <View style={styles.row}>
      <Pressable onPress={() => shift(-1)} hitSlop={12} accessibilityLabel="Previous month">
        <Ionicons name="chevron-back" size={22} color={t.text} />
      </Pressable>
      <Text style={[styles.label, { color: t.text }]}>{monthLabel(year, month)}</Text>
      <Pressable onPress={() => shift(1)} hitSlop={12} accessibilityLabel="Next month">
        <Ionicons name="chevron-forward" size={22} color={t.text} />
      </Pressable>
    </View>
  );
}

export function currentMonth() {
  const d = new Date();
  return { year: d.getFullYear(), month: d.getMonth() };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  label: { fontSize: 16, fontWeight: '700', minWidth: 140, textAlign: 'center' },
});
