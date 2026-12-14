import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/store';
import { logout, setTheme, syncNow } from '@/store/actions';
import type { ThemePref } from '@/store/slices';
import { API_URL } from '@/lib/config';
import { timeAgo } from '@/lib/format';
import { useTheme } from '@/theme';
import { Button, Card, Chip, Muted, Title } from '@/components/ui';

export default function SettingsScreen() {
  const t = useTheme();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const theme = useAppSelector((s) => s.settings.theme);
  const sync = useAppSelector((s) => s.sync);

  const confirmLogout = () => {
    const warning = sync.pending
      ? `You have ${sync.pending} change(s) not synced yet. They will be lost.`
      : 'You can log back in any time.';
    Alert.alert('Log out?', warning, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => dispatch(logout()) },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Text style={[styles.name, { color: t.text }]}>{user?.name}</Text>
        <Muted>{user?.email}</Muted>
      </Card>

      <Card style={{ gap: 10 }}>
        <Title>Sync</Title>
        <Row label="Network" value={sync.online ? 'Online' : 'Offline'} color={sync.online ? t.income : t.warn} />
        <Row label="Live updates" value={sync.live ? 'Connected' : 'Not connected'} color={sync.live ? t.income : t.muted} />
        <Row label="Waiting to sync" value={String(sync.pending)} />
        <Row label="Last synced" value={timeAgo(sync.lastSyncedAt)} />
        {sync.error && <Text style={{ color: t.expense, fontSize: 12 }}>{sync.error}</Text>}
        <Button title="Sync now" icon="sync" variant="ghost" loading={sync.status === 'syncing'} onPress={() => dispatch(syncNow())} />
        <Muted style={{ fontSize: 11 }}>Server: {API_URL}</Muted>
      </Card>

      <Card style={{ gap: 12 }}>
        <Title>Appearance</Title>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['system', 'light', 'dark'] as ThemePref[]).map((p) => (
            <Chip key={p} label={p[0].toUpperCase() + p.slice(1)} active={theme === p} onPress={() => dispatch(setTheme(p))} />
          ))}
        </View>
      </Card>

      <Button title="Log out" variant="danger" icon="log-out-outline" onPress={confirmLogout} />
    </ScrollView>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <Muted>{label}</Muted>
      <Text style={{ color: color ?? t.text, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  name: { fontSize: 18, fontWeight: '700', marginBottom: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
