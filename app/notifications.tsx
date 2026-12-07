import { useCallback, useLayoutEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import {
  getNotifications,
  markNotificationRead,
  markNotificationsRead,
} from '@/src/api/apiService';
import { resolveMediaUrl } from '@/src/api/config';
import { AppText, EmptyState, LoadingBlock, SecondaryButton } from '@/src/components/ui';
import type { AppNotification } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

function notificationText(item: AppNotification, t: TFunction): string {
  const actor = item.actorUsername || t('notifications.someone');
  const book = item.bookTitle || t('notifications.aBook');
  switch (item.type) {
    case 'FOLLOW':
      return t('notifications.follow', { actor });
    case 'COMMENT_LIKE':
      return t('notifications.commentLike', { actor });
    case 'SAME_BOOK':
      return (item.count ?? 1) <= 1
        ? t('notifications.sameBook', { actor, book })
        : t('notifications.sameBookMany', { count: item.count ?? 0, book });
    case 'WEEKLY_PICK_COMMENT':
      return t('notifications.weekly', { book });
    case 'AVATAR_APPROVED':
      return t('notifications.avatarApproved');
    case 'AVATAR_REJECTED':
      return t('notifications.avatarRejected');
    default:
      return t('notifications.fallback');
  }
}

function openTarget(router: ReturnType<typeof useRouter>, item: AppNotification) {
  const link = item.linkPath ?? '';
  if (link.startsWith('/book/')) {
    const id = link.split('/')[2];
    if (id) {
      router.push({ pathname: '/book/[id]', params: { id } });
      return;
    }
  }
  if (link.startsWith('/profile/')) {
    const username = decodeURIComponent(link.split('/')[2] ?? '');
    if (username) {
      router.push({ pathname: '/user/[username]', params: { username } });
      return;
    }
  }
  if (link.startsWith('/settings')) {
    router.push('/settings');
    return;
  }
  if (item.bookId) {
    router.push({ pathname: '/book/[id]', params: { id: String(item.bookId) } });
    return;
  }
  if (item.actorUsername) {
    router.push({
      pathname: '/user/[username]',
      params: { username: item.actorUsername },
    });
  }
}

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const navigation = useNavigation();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('notifications.title') });
  }, [navigation, t]);

  const load = useCallback(async () => {
    try {
      const data = await getNotifications(30);
      setItems(Array.isArray(data) ? data : []);
      setError(null);
    } catch {
      setError(t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const unread = items.some((item) => !item.read);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.padded}
    >
      {unread ? (
        <View style={styles.header}>
          <Pressable
            onPress={async () => {
              await markNotificationsRead();
              setItems((prev) => prev.map((item) => ({ ...item, read: true })));
            }}
          >
            <AppText variant="caption" color={colors.primary}>
              {t('notifications.markAll')}
            </AppText>
          </Pressable>
        </View>
      ) : null}
      {loading && items.length === 0 ? (
        <LoadingBlock />
      ) : error && items.length === 0 ? (
        <View style={{ gap: spacing.s12 }}>
          <EmptyState message={error} />
          <SecondaryButton label={t('common.retry')} onPress={load} />
        </View>
      ) : items.length === 0 ? (
        <EmptyState message={t('notifications.empty')} />
      ) : (
        items.map((item) => {
          const avatar = resolveMediaUrl(item.actorAvatarUrl);
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              onPress={async () => {
                if (!item.read) {
                  await markNotificationRead(item.id).catch(() => undefined);
                  setItems((prev) =>
                    prev.map((row) => (row.id === item.id ? { ...row, read: true } : row))
                  );
                }
                openTarget(router, item);
              }}
              style={({ pressed }) => [
                styles.row,
                {
                  backgroundColor: item.read ? 'transparent' : colors.surface,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.avatar,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                {avatar ? (
                  <Image source={{ uri: avatar }} style={styles.avatarImage} contentFit="cover" />
                ) : (
                  <AppText variant="caption">
                    {(item.actorUsername || '?').slice(0, 1)}
                  </AppText>
                )}
              </View>
              <View style={styles.body}>
                <AppText color={item.read ? colors.textSecondary : colors.text}>
                  {notificationText(item, t)}
                </AppText>
              </View>
              {!item.read ? (
                <View style={[styles.dot, { backgroundColor: colors.accent }]} />
              ) : null}
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  padded: {
    padding: spacing.md,
    gap: spacing.s12,
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    minHeight: 44,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 40,
    height: 40,
  },
  body: {
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
