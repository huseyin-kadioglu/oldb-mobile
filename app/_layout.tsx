import 'react-native-gesture-handler';
import { Stack, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, useColorScheme } from 'react-native';
import 'react-native-reanimated';

import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { DataRefreshProvider } from '@/src/context/DataRefreshContext';
import { hydrateLanguage } from '@/src/i18n';
import { getThemeColors } from '@/src/theme';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { isLoading, isAuthenticated } = useAuth();
  const [languageReady, setLanguageReady] = useState(false);
  const scheme = useColorScheme() ?? 'light';
  const colors = getThemeColors(scheme === 'dark' ? 'dark' : 'light');
  const pathname = usePathname();
  const router = useRouter();
  const opened = useRef(false);

  useEffect(() => {
    Keyboard.dismiss();
  }, [pathname]);

  useEffect(() => {
    let active = true;
    hydrateLanguage()
      .catch(() => undefined)
      .finally(() => {
        if (active) setLanguageReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoading && languageReady) {
      SplashScreen.hideAsync();
    }
  }, [isLoading, languageReady]);

  useEffect(() => {
    if (isLoading || !languageReady || opened.current) return;
    opened.current = true;
    if (!isAuthenticated) return;
    const path = pathname ?? '';
    if (path.includes('reset-password') || path.includes('claim-username')) return;
    router.replace('/(tabs)');
  }, [isAuthenticated, isLoading, languageReady, pathname, router]);

  if (isLoading || !languageReady) {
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
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/signup" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/claim-username" options={{ headerShown: false }} />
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
        <Stack.Screen name="discover/catalog" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="collection/[id]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="year/[year]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="settings/index" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="settings/edit-profile" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="settings/change-password" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="settings/language" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="settings/login-methods" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="settings/delete-account" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="settings/blocked-users" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="(auth)/forgot-password" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/reset-password" options={{ headerShown: false }} />
        <Stack.Screen name="user/[username]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="find-readers" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="connections/[username]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="book-readers/[id]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="notifications" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="reviews/[username]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="history/[username]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="activity/[username]" options={{ title: '', presentation: 'card' }} />
        <Stack.Screen name="admin" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <DataRefreshProvider>
        <RootNavigator />
      </DataRefreshProvider>
    </AuthProvider>
  );
}
