import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { formatMoney } from './format';

// Show alerts even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

let permission: boolean | null = null;

async function ensurePermission(): Promise<boolean> {
  if (permission !== null) return permission;
  // Android 13+ only shows the permission prompt once a channel exists.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('budgets', {
      name: 'Budget alerts',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  permission = current.granted || (await Notifications.requestPermissionsAsync()).granted;
  return permission;
}

/** Local notification (works offline and in Expo Go; no push server needed). */
export async function notifyBudget(category: string, spent: number, limit: number) {
  if (!(await ensurePermission())) return;
  const over = spent >= limit;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: over ? `🚨 ${category} budget exceeded` : `⚠️ ${category} budget at ${Math.round((spent / limit) * 100)}%`,
      body: over
        ? `You've spent ${formatMoney(spent)} of your ${formatMoney(limit)} limit this month.`
        : `${formatMoney(limit - spent)} left of your ${formatMoney(limit)} limit this month.`,
    },
    trigger: Platform.OS === 'android' ? { channelId: 'budgets' } : null,
  });
}
