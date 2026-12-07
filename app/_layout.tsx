import 'react-native-gesture-handler';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Keyboard, useColorScheme } from 'react-native';
import 'react-native-reanimated';

import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import '@/src/i18n';
import { getThemeColors } from '@/src/theme';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { isLoading } = useAuth();
  const scheme = useColorScheme() ?? 'light';
  const colors = getThemeColors(scheme === 'dark' ? 'dark' : 'light');
  const pathname = usePathname();

  useEffect(() => {
    Keyboard.dismiss();
  }, [pathname]);

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  if (isLoading) {
    return null;
  }

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: 'Georgia', fontWeight: '600' },
          headerBackTitle: '',
          headerBackButtonDisplayMode: 'minimal',
          headerBackVisible: true,
          headerLargeTitle: false,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/login" options={{ title: 'OLDB' }} />
        <Stack.Screen name="(auth)/signup" options={{ title: 'OLDB' }} />
        <Stack.Screen
          name="book/[id]"
          options={{
            title: '',
            presentation: 'card',
            animation: 'default',
            gestureEnabled: true,
          }}
        />
        <Stack.Screen name="author/[id]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="year/[year]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="settings/index" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="user/[username]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="notifications" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="reviews/[username]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="history/[username]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="activity/[username]" options={{ title: '', presentation: 'card' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}
