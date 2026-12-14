import { useEffect } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { store, useAppDispatch, useAppSelector } from '@/store';
import { bootstrap, syncNow } from '@/store/actions';
import { onlineChanged } from '@/store/slices';
import { useTheme } from '@/theme';

export default function RootLayout() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <RootNavigator />
      </SafeAreaProvider>
    </Provider>
  );
}

function RootNavigator() {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.auth.status);
  const t = useTheme();

  // Load the saved session + local database once.
  useEffect(() => {
    void dispatch(bootstrap());
  }, [dispatch]);

  // Network awareness: when the connection comes back, push everything saved offline.
  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      const online = state.isConnected === true && state.isInternetReachable !== false;
      const wasOnline = store.getState().sync.online;
      dispatch(onlineChanged(online));
      if (online && !wasOnline) void dispatch(syncNow());
    });
  }, [dispatch]);

  // Also sync whenever the app returns to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void dispatch(syncNow());
    });
    return () => sub.remove();
  }, [dispatch]);

  if (status === 'checking') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
        <ActivityIndicator size="large" color={t.primary} />
      </View>
    );
  }

  const signedIn = status === 'signedIn';
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.card },
          headerTintColor: t.text,
          contentStyle: { backgroundColor: t.bg },
        }}
      >
        {/* Protected routes: each group only exists while its guard is true */}
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="transaction" options={{ presentation: 'modal', title: 'Transaction' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}
