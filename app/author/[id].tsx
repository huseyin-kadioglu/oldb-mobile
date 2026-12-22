import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getAuthorById, rateAuthor } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import { BookCard } from '@/src/components/BookCard';
import { BookComments, revealScroller } from '@/src/components/BookComments';
import { ExpandableText } from '@/src/components/ExpandableText';
import { AppText, LoadingBlock, ProgressBar, SecondaryButton } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useDataRefresh } from '@/src/context/DataRefreshContext';
import type { AuthorDetail, BookDto } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';
import { radii, spacing } from '@/src/theme';

function CollectionBar({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const percent = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <View style={styles.block}>
      <View style={styles.barLabel}>
        <AppText variant="caption" color={colors.textSecondary}>
          {label}
        </AppText>
        <AppText variant="caption">
          {t('author.collection', { count, total, percent })}
        </AppText>
      </View>
      <ProgressBar value={percent} color={color} />
    </View>
  );
}

function HalfStars({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const colors = useThemeColors();
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((index) => {
        const full = value >= index;
        const half = !full && value >= index - 0.5;
        return (
          <View key={index} style={styles.starHit}>
            <AppText style={styles.starGlyph} color={colors.textMuted}>
              ★
            </AppText>
            {full || half ? (
              <View style={[styles.starClip, half ? styles.starHalf : null]} pointerEvents="none">
                <AppText style={styles.starGlyph} color={colors.accent}>
                  ★
                </AppText>
              </View>
            ) : null}
            <View style={styles.starTouch}>
              <Pressable style={styles.starSide} onPress={() => onChange(index - 0.5)} />
              <Pressable style={styles.starSide} onPress={() => onChange(index)} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const AUTHOR_SORTS = ['yearDesc', 'yearAsc', 'titleAsc', 'titleDesc', 'ratingDesc'] as const;
type AuthorSort = (typeof AUTHOR_SORTS)[number];

function bookYear(book: BookDto): number {
  return book.publicationYear ?? book.publishYear ?? 0;
}

function sortAuthorBooks(books: BookDto[], sort: AuthorSort): BookDto[] {
  const next = [...books];
  next.sort((a, b) => {
    if (sort === 'yearDesc') return bookYear(b) - bookYear(a);
    if (sort === 'yearAsc') return bookYear(a) - bookYear(b);
    if (sort === 'titleDesc') return (b.title ?? '').localeCompare(a.title ?? '', 'tr');
    if (sort === 'ratingDesc') return Number(b.averageRating ?? 0) - Number(a.averageRating ?? 0);
    return (a.title ?? '').localeCompare(b.title ?? '', 'tr');
  });
  return next;
}

function formatRating(value: number): string {
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

export default function AuthorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const { user, isAuthenticated } = useAuth();
  const { generation } = useDataRefresh();
  const listRef = useRef<FlatList<BookDto>>(null);
  const listOffset = useRef(0);
  const request = useRef(0);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const coverWidth = Math.floor((width - spacing.screen * 2 - spacing.sm * 3) / 4);

  const [author, setAuthor] = useState<AuthorDetail | null>(null);
  const [sort, setSort] = useState<AuthorSort>('yearDesc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const ticket = ++request.current;
    setError(null);
    try {
      const next = await getAuthorById(id);
      if (ticket !== request.current) return;
      setAuthor(next);
    } catch (e) {
      if (ticket !== request.current) return;
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      if (ticket === request.current) setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    setAuthor(null);
    setError(null);
    setLoading(true);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      Keyboard.dismiss();
      setLoading(true);
      load();
    }, [load, generation])
  );

  const works = useMemo(
    () => sortAuthorBooks(author?.books ?? [], sort),
    [author?.books, sort]
  );

  if (loading && !author) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingBlock />
      </View>
    );
  }

  if (!author) {
    return (
      <View style={[styles.pad, { backgroundColor: colors.background }]}>
        <AppText color={colors.danger}>{error ?? t('common.error')}</AppText>
        <SecondaryButton
          label={t('common.retry')}
          onPress={() => {
            setLoading(true);
            load();
          }}
        />
      </View>
    );
  }

  const portrait = resolveMediaUrl(author.portrait);
  const rating = Number(author.averageRating ?? 0);
  const rated = Number(author.ratingCount ?? 0) > 0 && rating > 0;
  const years =
    author.birthYear || author.deathYear
      ? t('author.years', {
          birth: author.birthYear ?? '',
          death: author.deathYear ?? '',
        })
      : null;

  return (
    <FlatList
      ref={listRef}
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.pad, { paddingBottom: insets.bottom + spacing.xl }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      removeClippedSubviews={false}
      scrollEventThrottle={16}
      onScroll={(event) => {
        listOffset.current = event.nativeEvent.contentOffset.y;
      }}
      numColumns={4}
      key="author-grid-4"
      columnWrapperStyle={works.length > 0 ? styles.row : undefined}
      data={works}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.identity}>
            <View style={[styles.portrait, { borderColor: colors.accent, backgroundColor: colors.surface }]}>
              {portrait ? (
                <Image source={{ uri: portrait }} style={styles.portraitImage} contentFit="cover" />
              ) : (
                <AppText variant="sectionTitle">{author.name?.slice(0, 1)}</AppText>
              )}
            </View>
            <View style={styles.meta}>
              <AppText variant="bookTitle">{author.name}</AppText>
              {author.country ? (
                <AppText variant="caption" color={colors.textSecondary}>
                  {author.country}
                </AppText>
              ) : null}
              {years ? (
                <AppText variant="caption" color={colors.textMuted}>
                  {years}
                </AppText>
              ) : null}
              {rated ? (
                <AppText variant="caption" color={colors.accent}>
                  {t('discover.ratingValue', { rating: formatRating(rating) })}
                </AppText>
              ) : null}
              {author.wonNobelPrize ? (
                <AppText variant="caption" color={colors.accent}>
                  {t('author.nobel', { year: author.nobelYear ?? '' })}
                </AppText>
              ) : null}
            </View>
          </View>
          <View style={styles.block}>
            <AppText variant="sectionTitle">{t('author.about')}</AppText>
            {author.description?.trim() ? (
              <ExpandableText key={author.id} text={author.description.trim()} collapsedLines={4} />
            ) : (
              <AppText color={colors.textSecondary}>{t('author.bioEmpty')}</AppText>
            )}
          </View>
          <CollectionBar
            label={t('author.readBar')}
            count={author.userReadCount ?? 0}
            total={author.totalBookCount ?? works.length}
            color={colors.progress}
          />
          <CollectionBar
            label={t('author.libraryBar')}
            count={author.userLibraryCount ?? 0}
            total={author.totalBookCount ?? works.length}
            color={colors.accent}
          />
          {isAuthenticated ? (
            <View style={[styles.rateRow, { borderColor: colors.border }]}>
              <AppText color={colors.textSecondary}>{t('author.rate')}</AppText>
              <HalfStars
                value={Number(author.userRating ?? 0)}
                onChange={async (value) => {
                  try {
                    await rateAuthor(author.id, value);
                    await load();
                  } catch (e) {
                    setError(extractApiErrorMessage(e, t('common.error')));
                  }
                }}
              />
            </View>
          ) : null}
          <View style={styles.worksHead}>
            <AppText>
              {t('author.count', { count: author.totalBookCount ?? works.length })}
            </AppText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sorts}
            >
              {AUTHOR_SORTS.map((id) => {
                const selected = sort === id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => setSort(id)}
                    style={[
                      styles.sortChip,
                      { borderColor: selected ? colors.primary : colors.border },
                    ]}
                  >
                    <AppText variant="caption" color={selected ? colors.primary : colors.textSecondary}>
                      {t(`author.sort.${id}`)}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
          {error ? <AppText color={colors.danger}>{error}</AppText> : null}
        </View>
      }
      renderItem={({ item }) => (
        <BookCard
          book={{ ...item, authorName: undefined }}
          width={coverWidth}
          hideAuthor
          showLibraryMark={isAuthenticated}
        />
      )}
      ListFooterComponentStyle={styles.comments}
      ListFooterComponent={
        <View>
          <BookComments
            targetType="AUTHOR"
            targetId={author.id}
            title={t('comment.authorTitle')}
            viewerUsername={user?.username}
            enabled={isAuthenticated}
            onComposerFocus={(pageY) => {
              const native = listRef.current?.getNativeScrollRef() ?? null;
              revealScroller(native, pageY, listOffset.current, true);
            }}
          />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  pad: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.s12,
  },
  header: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
  },
  rateRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  worksHead: {
    gap: spacing.sm,
  },
  sorts: {
    gap: spacing.sm,
  },
  sortChip: {
    minHeight: 32,
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.s12,
  },
  meta: {
    flex: 1,
    gap: spacing.xs,
  },
  portrait: {
    width: 72,
    height: 96,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  portraitImage: {
    width: 72,
    height: 96,
  },
  block: {
    gap: spacing.xs,
  },
  stars: {
    flexDirection: 'row',
    gap: 2,
  },
  starHit: {
    width: 44,
    height: 44,
    overflow: 'hidden',
  },
  starGlyph: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 44,
    fontSize: 28,
    lineHeight: 44,
  },
  starClip: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 44,
    height: 44,
    overflow: 'hidden',
  },
  starHalf: {
    width: 22,
  },
  starTouch: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
  },
  starSide: {
    flex: 1,
  },
  barLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  row: {
    justifyContent: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  comments: {
    width: '100%',
    marginTop: spacing.lg,
  },
});
