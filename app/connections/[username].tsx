import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  followUser,
  getFollowers,
  getFollowing,
  unfollowUser,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, LoadingBlock, SecondaryButton } from '@/src/components/ui';
import { UserDiscoveryRow } from '@/src/components/UserDiscoveryRow';
import { useAuth } from '@/src/context/AuthContext';
import type { UserDiscovery } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function ConnectionsScreen() {
  const { username, kind } = useLocalSearchParams<{ username: string; kind?: string }>();
  const mode = kind === 'following' ? 'following' : 'followers';
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState<UserDiscovery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyUser, setBusyUser] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!username) return;
    setError(null);
    setLoading(true);
    try {
      const next =
        mode === 'following'
          ? await getFollowing(username)
          : await getFollowers(username);
      setItems(next);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [mode, t, username]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const toggleFollow = async (user: UserDiscovery) => {
    if (!user.username || !isAuthenticated) return;
    setBusyUser(user.username);
    setError(null);
    try {
      if (user.following) {
        await unfollowUser(user.username);
        setItems((current) =>
          current.map((item) =>
            item.username === user.username ? { ...item, following: false } : item
          )
        );
      } else {
        await followUser(user.username);
        setItems((current) =>
          current.map((item) =>
            item.username === user.username ? { ...item, following: true } : item
          )
        );
      }
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setBusyUser(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen
        options={{
          title:
            mode === 'following' ? t('profile.following') : t('profile.followers'),
        }}
      />
      {loading ? (
        <LoadingBlock />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.userId ?? item.username)}
          contentContainerStyle={{
            paddingHorizontal: spacing.screen,
            paddingBottom: insets.bottom + spacing.xl,
          }}
          ListEmptyComponent={
            <View style={{ gap: spacing.sm, paddingTop: spacing.lg }}>
              <AppText variant="caption" color={colors.textMuted}>
                {error ?? t('discovery.listEmpty')}
              </AppText>
              {error ? (
                <SecondaryButton label={t('common.retry')} onPress={load} />
              ) : null}
            </View>
          }
          ListHeaderComponent={
            error && items.length > 0 ? (
              <AppText color={colors.danger}>{error}</AppText>
            ) : undefined
          }
          renderItem={({ item }) => (
            <UserDiscoveryRow
              user={item}
              onPress={() =>
                item.username &&
                router.push({
                  pathname: '/user/[username]',
                  params: { username: item.username },
                })
              }
              onFollowToggle={
                isAuthenticated ? () => toggleFollow(item) : undefined
              }
              followBusy={busyUser === item.username}
            />
          )}
        />
      )}
    </View>
  );
}
