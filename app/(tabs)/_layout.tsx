import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import FontAwesome from '@expo/vector-icons/FontAwesome';

import { NotificationBell } from '@/src/components/NotificationBell';
import { useAuth } from '@/src/context/AuthContext';
import { useThemeColors } from '@/src/hooks/useThemeColors';

function TabIcon(props: {
  name: ComponentProps<typeof FontAwesome>['name'];
  color: string;
}) {
  return <FontAwesome size={18} {...props} />;
}

function SettingsButton() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('profile.settings')}
      onPress={() => router.push('/settings')}
      hitSlop={8}
      style={({ pressed }) => ({
        minWidth: 44,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <FontAwesome name="cog" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

function FindReadersButton() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('discovery.findReaders')}
      onPress={() => router.push('/find-readers')}
      hitSlop={8}
      style={({ pressed }) => ({
        minWidth: 44,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <FontAwesome name="user-plus" size={17} color={colors.textSecondary} />
    </Pressable>
  );
}

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function TabLayout() {
  const { t } = useTranslation();
  const colors = useThemeColors();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: 'Georgia', fontWeight: '600' },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
        },
        tabBarItemStyle: { minHeight: 44 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.home'),
          headerRight: () => <NotificationBell />,
          tabBarIcon: ({ color }) => (
            <TabIcon name="home" color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="discover"
        options={{
          title: t('tabs.discover'),
          tabBarIcon: ({ color }) => (
            <TabIcon name="search" color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title: t('tabs.activity'),
          headerRight: () => <FindReadersButton />,
          tabBarIcon: ({ color }) => (
            <TabIcon name="newspaper-o" color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: t('tabs.library'),
          headerRight: () => <SettingsButton />,
          tabBarIcon: ({ color }) => (
            <TabIcon name="book" color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t('tabs.profile'),
          headerRight: () => <SettingsButton />,
          tabBarIcon: ({ color }) => (
            <TabIcon name="user" color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
