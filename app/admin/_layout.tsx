import { Redirect, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/src/context/AuthContext';
import { isStaffRole } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';

export default function AdminLayout() {
  const { user, isAuthenticated } = useAuth();
  const { t } = useTranslation();
  const colors = useThemeColors();

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }
  if (!isStaffRole(user?.role)) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: 'Georgia', fontWeight: '600' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: t('admin.title') }} />
      <Stack.Screen name="shelves" options={{ title: t('admin.shelves') }} />
      <Stack.Screen name="shelf/[id]" options={{ title: t('admin.shelfEdit') }} />
      <Stack.Screen name="store-links" options={{ title: t('admin.storeLinks') }} />
    </Stack>
  );
}
