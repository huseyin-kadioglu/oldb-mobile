import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  getDiscoverBooks,
  getDiscoverCollections,
  getSearchSuggestions,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import {
  AppText,
  BookCover,
  EmptyState,
  LoadingBlock,
} from '@/src/components/ui';
import type { BookDto, EditorialShelf, SearchSuggestions } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing, typography } from '@/src/theme';

export default function DiscoverScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ genre?: string | string[]; q?: string | string[] }>();
  const inputRef = useRef<{ blur: () => void } | null>(null);
  const { width } = useWindowDimensions();
  const cardGap = spacing.sm;
  const cardWidth = (width - spacing.screen * 2 - cardGap) / 2;

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestions | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchBottom, setSearchBottom] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [allBooks, setAllBooks] = useState<BookDto[]>([]);
  const [allTotal, setAllTotal] = useState(0);
  const [allLoading, setAllLoading] = useState(false);

  const [collections, setCollections] = useState<EditorialShelf[]>([]);
  const [catalogTotal, setCatalogTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const rawGenre = params.genre;
    const genre = Array.isArray(rawGenre) ? rawGenre[0] : rawGenre;
    const rawQ = params.q;
    const q = Array.isArray(rawQ) ? rawQ[0] : rawQ;
    if ((typeof genre === 'string' && genre.trim()) || (typeof q === 'string' && q.trim())) {
      router.replace({
        pathname: '/discover/catalog',
        params: {
          ...(typeof genre === 'string' && genre.trim() ? { genre: genre.trim() } : {}),
          ...(typeof q === 'string' && q.trim() ? { q: q.trim() } : {}),
        },
      });
    }
  }, [params.genre, params.q, router]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [shelfResult, catalog] = await Promise.all([
        getDiscoverCollections(),
        getDiscoverBooks({ page: 0, size: 1 }).catch(() => null),
      ]);
      setCollections(shelfResult.items ?? []);
      setCatalogTotal(catalog?.totalElements ?? null);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    setShowAll(false);
    setAllBooks([]);
    setAllTotal(0);
  }, [debounced]);

  useEffect(() => {
    if (debounced.length < 2) {
      setSuggestions(null);
      setSuggestLoading(false);
      return;
    }
    const controller = new AbortController();
    setSuggestLoading(true);
    getSearchSuggestions(debounced, { signal: controller.signal })
      .then((next) => {
        if (!controller.signal.aborted) setSuggestions(next);
      })
      .catch(() => {
        if (!controller.signal.aborted) setSuggestions(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setSuggestLoading(false);
      });
    return () => controller.abort();
  }, [debounced]);

  const closeSearch = () => {
    setQuery('');
    setDebounced('');
    setSuggestions(null);
    setShowAll(false);
    setAllBooks([]);
    setSearchFocused(false);
    inputRef.current?.blur();
  };

  const expandResults = async () => {
    const q = query.trim();
    if (q.length < 2) return;
    setShowAll(true);
    setAllLoading(true);
    try {
      const result = await getDiscoverBooks({ q, page: 0, size: 24 });
      setAllBooks(result.content ?? []);
      setAllTotal(result.totalElements ?? result.content?.length ?? 0);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
      setAllBooks([]);
    } finally {
      setAllLoading(false);
    }
  };

  const bookHits = (suggestions?.books ?? [])
    .filter((book, index, list) => list.findIndex((item) => item.id === book.id) === index)
    .slice(0, 6);
  const authorHits = (suggestions?.authors ?? []).slice(0, 6);
  const visibleBooks = showAll ? allBooks : bookHits;
  const bookCount = showAll ? allTotal : bookHits.length;
  const searchOpen = searchFocused || query.trim().length > 0;

  const openBook = (bookId: number) => {
    closeSearch();
    router.push({ pathname: '/book/[id]', params: { id: String(bookId) } });
  };

  const openAuthor = (id: number) => {
    closeSearch();
    router.push({ pathname: '/author/[id]', params: { id: String(id) } });
  };

  const authorLine = (author: { bookCount?: number; country?: string | null }) =>
    [author.bookCount ? t('discover.workCount', { count: author.bookCount }) : '', author.country]
      .filter(Boolean)
      .join(' · ');

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={styles.searchWrap}
        onLayout={(event) => {
          const { y, height } = event.nativeEvent.layout;
          setSearchBottom(y + height);
        }}
      >
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchField,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <FontAwesome name="search" size={14} color={colors.textMuted} />
            <TextInput
              ref={(node) => {
                inputRef.current = node as { blur: () => void } | null;
              }}
              value={query}
              onChangeText={setQuery}
              onFocus={() => setSearchFocused(true)}
              placeholder={t('discover.searchPlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={closeSearch}
                hitSlop={8}
                style={styles.iconHit}
              >
                <FontAwesome name="times" size={14} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          {searchOpen ? (
            <Pressable
              accessibilityRole="button"
              onPress={closeSearch}
              hitSlop={8}
              style={styles.cancelHit}
            >
              <AppText color={colors.primary}>{t('discover.cancel')}</AppText>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        pointerEvents={searchOpen ? 'none' : 'auto'}
        contentContainerStyle={styles.hub}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/discover/catalog')}
          style={[styles.allBooks, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <FontAwesome name="book" size={14} color={colors.accent} />
          <AppText style={styles.allBooksLabel}>{t('discover.allBooks')}</AppText>
          {catalogTotal != null ? (
            <AppText variant="caption" color={colors.textSecondary}>
              {t('library.bookCount', { count: catalogTotal })}
            </AppText>
          ) : null}
          <FontAwesome name="chevron-right" size={12} color={colors.textMuted} />
        </Pressable>

        <AppText variant="sectionTitle">{t('discover.collections')}</AppText>
        {loading ? <LoadingBlock /> : null}
        {error ? <EmptyState message={error} /> : null}
        {!loading && !error && collections.length === 0 ? (
          <EmptyState message={t('discover.collectionsEmpty')} />
        ) : null}
        <View style={styles.grid}>
          {collections.map((shelf) => (
            <CollectionCard
              key={shelf.id}
              shelf={shelf}
              width={cardWidth}
              onPress={() =>
                router.push({ pathname: '/collection/[id]', params: { id: String(shelf.id) } })
              }
            />
          ))}
        </View>
      </ScrollView>

      {searchOpen ? (
        <View
          style={[
            styles.overlay,
            { top: searchBottom, backgroundColor: colors.background },
          ]}
        >
          <ScrollView
            style={styles.overlayScroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.overlayContent}
          >
            {debounced.length >= 2 && suggestLoading && authorHits.length === 0 && bookHits.length === 0 ? (
              <LoadingBlock />
            ) : null}
            {authorHits.length > 0 ? (
              <View style={styles.suggestBlock}>
                <View style={styles.sectionHead}>
                  <AppText variant="label">{t('discover.authors')}</AppText>
                  <AppText variant="caption" color={colors.textMuted}>
                    {t('discover.resultCount', { count: authorHits.length })}
                  </AppText>
                </View>
                {authorHits.map((author) => {
                  const portrait = resolveMediaUrl(author.imageUrl);
                  const meta = authorLine(author);
                  return (
                    <Pressable
                      key={author.id}
                      accessibilityRole="button"
                      style={styles.suggestRow}
                      onPress={() => openAuthor(author.id)}
                    >
                      <View style={[styles.portrait, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                        {portrait ? (
                          <Image source={{ uri: portrait }} style={styles.portraitImage} contentFit="cover" />
                        ) : (
                          <AppText variant="caption">{author.name?.slice(0, 1)}</AppText>
                        )}
                      </View>
                      <View style={styles.suggestText}>
                        <AppText numberOfLines={1}>{author.name}</AppText>
                        {meta ? (
                          <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                            {meta}
                          </AppText>
                        ) : null}
                      </View>
                      <FontAwesome name="chevron-right" size={12} color={colors.textMuted} />
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {visibleBooks.length > 0 || allLoading ? (
              <View style={[styles.suggestBlock, authorHits.length > 0 ? styles.sectionRule : null, authorHits.length > 0 ? { borderColor: colors.border } : null]}>
                <View style={styles.sectionHead}>
                  <AppText variant="label">{t('discover.books')}</AppText>
                  <AppText variant="caption" color={colors.textMuted}>
                    {t('discover.resultCount', { count: bookCount })}
                  </AppText>
                </View>
                {allLoading ? <LoadingBlock /> : null}
                {visibleBooks.map((book) => (
                  <Pressable
                    key={book.id}
                    accessibilityRole="button"
                    style={styles.suggestRow}
                    onPress={() => openBook(book.id)}
                  >
                    <BookCover uri={book.coverUrl} width={36} height={54} />
                    <View style={styles.suggestText}>
                      <AppText numberOfLines={1}>{book.title}</AppText>
                      {book.authorName ? (
                        <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                          {book.authorName}
                        </AppText>
                      ) : null}
                    </View>
                    <FontAwesome name="chevron-right" size={12} color={colors.textMuted} />
                  </Pressable>
                ))}
              </View>
            ) : null}
            {debounced.length >= 2 && !suggestLoading && !allLoading && authorHits.length === 0 && visibleBooks.length === 0 ? (
              <EmptyState message={t('discover.empty')} />
            ) : null}
            {!showAll && debounced.length >= 2 && (authorHits.length > 0 || bookHits.length > 0) ? (
              <Pressable accessibilityRole="button" onPress={expandResults} style={styles.showAll}>
                <AppText color={colors.primary}>{t('discover.showAll')} →</AppText>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

function CollectionCard({
  shelf,
  width,
  onPress,
}: {
  shelf: EditorialShelf;
  width: number;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const covers = (shelf.books ?? [])
    .map((book) => book.coverUrl)
    .filter((url): url is string => !!url)
    .slice(0, 4);
  const height = Math.round(width * 0.72);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shelf.title}
      onPress={onPress}
      style={({ pressed }) => [{ width, opacity: pressed ? 0.86 : 1, gap: spacing.xs }]}
    >
      <View
        style={[
          styles.coverCard,
          { height, backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {covers.length === 0 ? (
          <View style={styles.coverFallback}>
            <FontAwesome name="bookmark" size={22} color={colors.textMuted} />
          </View>
        ) : covers.length === 1 ? (
          <CoverFill uri={covers[0]} />
        ) : (
          <View style={styles.mosaic}>
            {covers.map((uri, index) => (
              <View key={`${shelf.id}-${index}`} style={styles.mosaicCell}>
                <CoverFill uri={uri} />
              </View>
            ))}
          </View>
        )}
      </View>
      <AppText numberOfLines={2}>{shelf.title}</AppText>
    </Pressable>
  );
}

function CoverFill({ uri }: { uri: string }) {
  const resolved = resolveMediaUrl(uri);
  if (!resolved) return null;
  return <Image source={{ uri: resolved }} style={styles.coverFill} contentFit="cover" />;
}

const styles = StyleSheet.create({
  searchWrap: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    marginBottom: spacing.sm,
    zIndex: 5,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.body.fontSize,
    paddingVertical: spacing.sm,
  },
  iconHit: {
    minWidth: 32,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelHit: {
    minHeight: 44,
    justifyContent: 'center',
  },
  hub: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  allBooks: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  allBooksLabel: {
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  coverCard: {
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  coverFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverFill: {
    width: '100%',
    height: '100%',
  },
  mosaic: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  mosaicCell: {
    width: '50%',
    height: '50%',
    overflow: 'hidden',
  },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 4,
    overflow: 'hidden',
  },
  overlayScroll: {
    flex: 1,
  },
  overlayContent: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  suggestBlock: {
    gap: spacing.s12,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionRule: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
  },
  showAll: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
  },
  suggestText: {
    flex: 1,
    gap: spacing.xs,
  },
  portrait: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  portraitImage: {
    width: 36,
    height: 36,
  },
});
