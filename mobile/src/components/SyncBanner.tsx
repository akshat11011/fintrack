import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppSelector } from '../store';
import { useTheme } from '../theme';

/** Tells the user when they're offline and how many changes are waiting to sync. */
export function SyncBanner() {
  const t = useTheme();
  const { online, pending, status, error } = useAppSelector((s) => s.sync);

  if (online && status !== 'error') return null;

  const text = !online
    ? `Offline: changes are saved on this phone${pending ? ` (${pending} waiting to sync)` : ''}`
    : `Sync problem: ${error ?? 'unknown error'}`;

  return (
    <View style={[styles.banner, { backgroundColor: online ? t.expense : t.warn }]} accessibilityLiveRegion="polite">
      <Ionicons name={online ? 'warning' : 'cloud-offline'} size={16} color="#fff" />
      <Text style={styles.text} numberOfLines={2}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  text: { color: '#fff', fontSize: 13, fontWeight: '600', flex: 1 },
});
