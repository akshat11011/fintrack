import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { CATEGORY_COLORS, formatMoney } from '../lib/format';
import { useTheme } from '../theme';

/**
 * Charts drawn by hand (Views + SVG) instead of a heavy chart library:
 * smaller bundle, works in Expo Go, and every line is explainable in an interview.
 */

export function DailyBars({ data }: { data: { day: number; income: number; expense: number }[] }) {
  const t = useTheme();
  const max = Math.max(1, ...data.map((d) => Math.max(d.income, d.expense)));
  const HEIGHT = 120;
  return (
    <View>
      <View style={[styles.bars, { height: HEIGHT }]}>
        {data.map((d) => (
          <View key={d.day} style={styles.barSlot} accessibilityLabel={`Day ${d.day}: income ${d.income}, expense ${d.expense}`}>
            <View style={[styles.bar, { height: (d.income / max) * HEIGHT, backgroundColor: t.income }]} />
            <View style={[styles.bar, { height: (d.expense / max) * HEIGHT, backgroundColor: t.expense }]} />
          </View>
        ))}
      </View>
      <View style={styles.axis}>
        {[1, Math.ceil(data.length / 2), data.length].map((d) => (
          <Text key={d} style={{ color: t.muted, fontSize: 11 }}>{d}</Text>
        ))}
      </View>
      <View style={styles.legend}>
        <Legend color={t.income} label="Income" />
        <Legend color={t.expense} label="Expense" />
      </View>
    </View>
  );
}

export function Donut({ data, total }: { data: { category: string; total: number }[]; total: number }) {
  const t = useTheme();
  const SIZE = 140;
  const STROKE = 22;
  const r = (SIZE - STROKE) / 2;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  return (
    <View style={styles.donutRow}>
      <View>
        <Svg width={SIZE} height={SIZE}>
          <G rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={r} stroke={t.border} strokeWidth={STROKE} fill="none" />
            {data.map((d) => {
              const length = (d.total / total) * circumference;
              const circle = (
                <Circle
                  key={d.category}
                  cx={SIZE / 2}
                  cy={SIZE / 2}
                  r={r}
                  stroke={CATEGORY_COLORS[d.category] ?? '#94a3b8'}
                  strokeWidth={STROKE}
                  strokeDasharray={`${length} ${circumference}`}
                  strokeDashoffset={-offset}
                  fill="none"
                />
              );
              offset += length;
              return circle;
            })}
          </G>
        </Svg>
        <View style={styles.donutCenter} pointerEvents="none">
          <Text style={{ color: t.muted, fontSize: 11 }}>Spent</Text>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 13 }}>{formatMoney(total)}</Text>
        </View>
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        {data.slice(0, 6).map((d) => (
          <View key={d.category} style={styles.legendRow}>
            <Legend color={CATEGORY_COLORS[d.category] ?? '#94a3b8'} label={d.category} />
            <Text style={{ color: t.muted, fontSize: 12 }}>{Math.round((d.total / total) * 100)}%</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function BudgetBar({ category, spent, limit, percent }: { category: string; spent: number; limit: number; percent: number }) {
  const t = useTheme();
  const color = percent >= 100 ? t.expense : percent >= 80 ? t.warn : t.income;
  return (
    <View style={{ gap: 6 }}>
      <View style={styles.legendRow}>
        <Text style={{ color: t.text, fontWeight: '600' }}>{category}</Text>
        <Text style={{ color: t.muted, fontSize: 12 }}>{formatMoney(spent)} / {formatMoney(limit)}</Text>
      </View>
      <View style={[styles.track, { backgroundColor: t.border }]}>
        <View style={[styles.fill, { width: `${Math.min(percent, 100)}%`, backgroundColor: color }]} />
      </View>
      {percent >= 100 && <Text style={{ color: t.expense, fontSize: 12 }}>Over by {formatMoney(spent - limit)}</Text>}
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      <Text style={{ color: t.text, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  barSlot: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 1 },
  bar: { flex: 1, borderTopLeftRadius: 2, borderTopRightRadius: 2, minHeight: 0 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  legend: { flexDirection: 'row', gap: 16, marginTop: 8 },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  donutCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  legendRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 8, borderRadius: 99, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 99 },
});
