import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { followUser, searchUsers, unfollowUser } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, LoadingBlock } from '@/src/components/ui';
import { UserDiscoveryRow } from '@/src/components/UserDiscoveryRow';
import type { UserDiscovery } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing, typography } from '@/src/theme';

export default function FindReadersScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserDiscovery[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyUser, setBusyUser] = useState<string | null>(null);

  const runSearch = useCallback(
    async (value: string) => {
      const q = value.trim();
      if (q.length < 2) {
        setResults([]);
        setError(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const next = await searchUsers(q);
        setResults(next);
      } catch (e) {
        setError(extractApiErrorMessage(e, t('common.error')));
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [t]
  );

  useEffect(() => {
    const handle = setTimeout(() => runSearch(query), 280);
    return () => clearTimeout(handle);
  }, [query, runSearch]);

  const openUser = (username?: string) => {
    if (!username) return;
    router.push({ pathname: '/user/[username]', params: { username } });
  };

  const toggleFollow = async (user: UserDiscovery) => {
    if (!user.username) return;
    setBusyUser(user.username);
    setError(null);
    try {
      if (user.following) {
        await unfollowUser(user.username);
        setResults((current) =>
          current.map((item) =>
            item.username === user.username ? { ...item, following: false } : item
          )
        );
      } else {
        await followUser(user.username);
        setResults((current) =>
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
      <Stack.Screen options={{ title: t('discovery.findReaders') }} />
      <View style={[styles.searchWrap, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <FontAwesome name="search" size={14} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('discovery.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          style={[styles.input, { color: colors.text }]}
        />
        {query.length > 0 ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <FontAwesome name="times-circle" size={16} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <AppText color={colors.danger} style={styles.message}>
          {error}
        </AppText>
      ) : null}

      {loading ? (
        <LoadingBlock />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => String(item.userId ?? item.username)}
          contentContainerStyle={{
            paddingHorizontal: spacing.screen,
            paddingBottom: insets.bottom + spacing.xl,
          }}
          ListEmptyComponent={
            <AppText variant="caption" color={colors.textMuted} style={styles.message}>
              {query.trim().length < 2
                ? t('discovery.searchHint')
                : t('discovery.noResults')}
            </AppText>
          }
          renderItem={({ item }) => (
            <UserDiscoveryRow
              user={item}
              onPress={() => openUser(item.username)}
              onFollowToggle={() => toggleFollow(item)}
              followBusy={busyUser === item.username}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    marginHorizontal: spacing.screen,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    minHeight: 42,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.s12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    fontFamily: typography.body.fontFamily,
    fontSize: 15,
    paddingVertical: spacing.sm,
  },
  message: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
  },
});
