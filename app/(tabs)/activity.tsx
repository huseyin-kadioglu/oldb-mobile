import { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getFollowingActivity } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import {
  AppText,
  BookCover,
  EmptyState,
  LoadingBlock,
  PrimaryButton,
  SecondaryButton,
} from '@/src/components/ui';
import type { FeaturedBook, GroupedActivity } from '@/src/domain/types';
import i18n from '@/src/i18n';
import { useReduceMotion } from '@/src/hooks/useReduceMotion';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

const PAGE = 20;

function relativeTime(value: string | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((start - day) / 86400000);
  if (diffDays <= 0) return i18n.t('activity.today');
  if (diffDays === 1) return i18n.t('activity.yesterday');
  if (diffDays < 14) return i18n.t('activity.daysAgo', { count: diffDays });
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(date);
}

function sentence(item: GroupedActivity): string {
  const name = item.username || '';
  const title = item.books?.[0]?.title || '';
  const extra = Math.max(0, (item.bookCount ?? item.books?.length ?? 1) - 1);
  const key = extra > 0 ? `activity.many.${item.type}` : `activity.one.${item.type}`;
  return i18n.t(key, { name, title, count: extra });
}

export default function ActivityScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [items, setItems] = useState<GroupedActivity[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [followingAnyone, setFollowingAnyone] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<GroupedActivity | null>(null);

  const load = useCallback(async (nextPage: number, replace: boolean) => {
    setError(null);
    if (replace) setLoading(true);
    try {
      const result = await getFollowingActivity(nextPage, PAGE);
      const next = result.items ?? [];
      setItems((current) => (replace ? next : [...current, ...next]));
      setPage(nextPage);
      setHasMore(Boolean(result.hasMore));
      setFollowingAnyone(result.followingAnyone !== false);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      load(0, true);
    }, [load])
  );

  const openUser = (username?: string) => {
    if (!username) return;
    setOpen(null);
    router.push({ pathname: '/user/[username]', params: { username } });
  };

  const openBook = (id?: number) => {
    if (id == null) return;
    setOpen(null);
    router.push(`/book/${id}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {loading && items.length === 0 ? (
        <LoadingBlock />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingHorizontal: spacing.screen,
            paddingTop: spacing.sm,
            paddingBottom: insets.bottom + spacing.xl,
            gap: spacing.sm,
          }}
          onEndReached={() => {
            if (hasMore && !loading) load(page + 1, false);
          }}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              {error ? (
                <>
                  <EmptyState message={error} />
                  <SecondaryButton label={t('common.retry')} onPress={() => load(0, true)} />
                </>
              ) : followingAnyone ? (
                <EmptyState message={t('activity.empty')} />
              ) : (
                <View style={styles.emptyDiscover}>
                  <View
                    style={[
                      styles.emptyIcon,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <FontAwesome name="users" size={28} color={colors.textMuted} />
                  </View>
                  <AppText style={styles.emptyTitle}>{t('discovery.emptyTitle')}</AppText>
                  <AppText
                    variant="caption"
                    color={colors.textSecondary}
                    style={styles.emptyBody}
                  >
                    {t('discovery.emptyBody')}
                  </AppText>
                  <PrimaryButton
                    label={t('discovery.findReaders')}
                    onPress={() => router.push('/find-readers')}
                  />
                </View>
              )}
            </View>
          }
          ListFooterComponent={
            error && items.length > 0 ? (
              <SecondaryButton label={t('common.retry')} onPress={() => load(0, true)} />
            ) : undefined
          }
          renderItem={({ item }) => {
            const covers = (item.books ?? []).slice(0, 4);
            const extra = Math.max(0, (item.bookCount ?? 0) - covers.length);
            return (
              <Pressable
                accessibilityRole="button"
                onPress={() => setOpen(item)}
                style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1, gap: spacing.xs }]}
              >
                <View style={styles.top}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={item.username}
                    onPress={() => openUser(item.username)}
                    style={styles.person}
                  >
                    <Avatar uri={item.avatarUrl} name={item.username} />
                    <AppText numberOfLines={2} style={styles.sentence}>
                      {sentence(item)}
                    </AppText>
                  </Pressable>
                  <AppText variant="caption" color={colors.textMuted}>
                    {relativeTime(item.occurredAt)}
                  </AppText>
                </View>
                <View style={styles.covers}>
                  {covers.map((book) => (
                    <Pressable key={book.id} onPress={() => openBook(book.id)} hitSlop={4}>
                      <BookCover uri={book.coverUrl} width={36} height={54} />
                    </Pressable>
                  ))}
                  {extra > 0 ? (
                    <View style={[styles.more, { borderColor: colors.border }]}>
                      <AppText variant="caption" color={colors.textSecondary}>+{extra}</AppText>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}
      <BookSheet
        item={open}
        reduceMotion={reduceMotion}
        onClose={() => setOpen(null)}
        onUser={openUser}
        onBook={openBook}
      />
    </View>
  );
}

function Avatar({ uri, name }: { uri?: string | null; name?: string }) {
  const colors = useThemeColors();
  const resolved = resolveMediaUrl(uri);
  const letter = (name || '?').trim().charAt(0).toUpperCase();
  return (
    <View style={[styles.avatar, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      {resolved ? (
        <Image source={{ uri: resolved }} style={styles.avatarImage} contentFit="cover" />
      ) : (
        <AppText variant="caption">{letter}</AppText>
      )}
    </View>
  );
}

function BookSheet({
  item,
  reduceMotion,
  onClose,
  onUser,
  onBook,
}: {
  item: GroupedActivity | null;
  reduceMotion: boolean;
  onClose: () => void;
  onUser: (username?: string) => void;
  onBook: (id?: number) => void;
}) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const books: FeaturedBook[] = item?.books ?? [];
  return (
    <Modal visible={!!item} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={onClose}>
        <Pressable
          onPress={() => undefined}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom, spacing.md),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          {item ? (
            <Pressable onPress={() => onUser(item.username)} style={styles.person}>
              <Avatar uri={item.avatarUrl} name={item.username} />
              <AppText numberOfLines={2} style={styles.sentence}>{sentence(item)}</AppText>
            </Pressable>
          ) : null}
          {books.map((book) => (
            <Pressable
              key={book.id}
              accessibilityRole="button"
              accessibilityLabel={book.title}
              onPress={() => onBook(book.id)}
              style={({ pressed }) => [styles.bookRow, { opacity: pressed ? 0.72 : 1 }]}
            >
              <BookCover uri={book.coverUrl} width={36} height={54} />
              <AppText numberOfLines={2} style={{ flex: 1 }}>{book.title}</AppText>
              <FontAwesome name="chevron-right" size={12} color={colors.textMuted} />
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  emptyWrap: {
    paddingTop: spacing.xl,
    gap: spacing.md,
    alignItems: 'stretch',
  },
  emptyDiscover: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.lg,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    fontFamily: 'Georgia',
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyBody: {
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  person: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minWidth: 0,
  },
  sentence: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
  },
  covers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: 40,
  },
  more: {
    width: 36,
    height: 54,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 32,
    height: 32,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '80%',
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 54,
  },
});
