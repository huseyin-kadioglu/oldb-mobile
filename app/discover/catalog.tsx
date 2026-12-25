import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import type { ComponentProps } from 'react';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getBooksByPublishYear, getDiscoverBooks, getSearchSuggestions } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import { BookCard } from '@/src/components/BookCard';
import {
  AppText,
  BookCover,
  EmptyState,
  LoadingBlock,
} from '@/src/components/ui';
import type { BookDto, SearchSuggestions } from '@/src/domain/types';
import { useReduceMotion } from '@/src/hooks/useReduceMotion';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { coverWidthFor } from '@/src/storage/gridColumns';
import { palette, radii, spacing, typography } from '@/src/theme';

const SORTS = [
  { id: 'mostRead', icon: 'line-chart' },
  { id: 'highestRating', icon: 'star-o' },
  { id: 'mostFavorited', icon: 'heart-o' },
  { id: 'newest', icon: 'clock-o' },
] as const satisfies readonly { id: string; icon: ComponentProps<typeof FontAwesome>['name'] }[];

const RATINGS = ['', '3', '4'] as const;
const LANGS = ['', 'tur', 'eng'] as const;

export default function DiscoverCatalogScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const reduceMotion = useReduceMotion();
  const router = useRouter();
  const params = useLocalSearchParams<{ genre?: string | string[]; q?: string | string[] }>();
  const catalogQuery = (() => {
    const raw = params.q;
    const next = Array.isArray(raw) ? raw[0] : raw;
    return typeof next === 'string' ? next.trim() : '';
  })();
  const inputRef = useRef<{ blur: () => void } | null>(null);
  const { width } = useWindowDimensions();
  const coverWidth = coverWidthFor(width, 4, spacing.screen, spacing.sm);

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sort, setSort] = useState<(typeof SORTS)[number]['id']>('mostRead');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [genre, setGenre] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [authorId, setAuthorId] = useState<number | null>(null);
  const [minRating, setMinRating] = useState<(typeof RATINGS)[number]>('');
  const [language, setLanguage] = useState<(typeof LANGS)[number]>('');
  const [editorChoice, setEditorChoice] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestions | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchBottom, setSearchBottom] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [allBooks, setAllBooks] = useState<BookDto[]>([]);
  const [allTotal, setAllTotal] = useState(0);
  const [allLoading, setAllLoading] = useState(false);
  const [yearWinner, setYearWinner] = useState<BookDto | null>(null);
  const [yearLaureate, setYearLaureate] = useState<string | null>(null);

  const [books, setBooks] = useState<BookDto[]>([]);
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const raw = params.genre;
    const next = Array.isArray(raw) ? raw[0] : raw;
    if (typeof next === 'string' && next.trim()) {
      setGenre(next.trim());
      setFiltersOpen(false);
    }
  }, [params.genre]);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    setShowAll(false);
    setAllBooks([]);
    setAllTotal(0);
  }, [debounced]);

  const load = useCallback(
    async (pageIndex: number, append: boolean) => {
      setError(null);
      if (!append) setLoading(true);
      try {
        const result = await getDiscoverBooks({
          q: catalogQuery || undefined,
          sort,
          genre: genre.trim() || undefined,
          author: authorId ? undefined : authorName.trim() || undefined,
          authorId: authorId ?? undefined,
          minRating: minRating || undefined,
          language: language || undefined,
          editorChoice: editorChoice || undefined,
          page: pageIndex,
          size: 24,
        });
        const next = result.content ?? [];
        setBooks((prev) => (append ? [...prev, ...next] : next));
        setPage(pageIndex);
        setLast(!!result.last);
      } catch (e) {
        setError(extractApiErrorMessage(e, t('common.error')));
      } finally {
        setLoading(false);
      }
    },
    [authorId, authorName, catalogQuery, editorChoice, genre, language, minRating, sort, t]
  );

  useEffect(() => {
    load(0, false);
  }, [load]);

  const searchedYear = (() => {
    const raw = (catalogQuery || debounced).trim();
    return /^\d{4}$/.test(raw) ? raw : '';
  })();

  useEffect(() => {
    if (!searchedYear) {
      setYearWinner(null);
      setYearLaureate(null);
      return;
    }
    let active = true;
    getBooksByPublishYear(searchedYear)
      .then((page) => {
        if (!active) return;
        setYearWinner(page.nobelPrizeWinner ?? null);
        setYearLaureate(page.author?.name ?? page.nobelPrizeWinner?.authorName ?? null);
      })
      .catch(() => {
        if (!active) return;
        setYearWinner(null);
        setYearLaureate(null);
      });
    return () => {
      active = false;
    };
  }, [searchedYear]);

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

  const clearFilters = () => {
    setGenre('');
    setAuthorName('');
    setAuthorId(null);
    setMinRating('');
    setLanguage('');
    setEditorChoice(false);
  };

  const chip = (selected: boolean) => ({
    borderColor: selected ? colors.accent : colors.border,
    backgroundColor: colors.surfaceElevated,
  });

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
      <Stack.Screen options={{ title: t('discover.allBooks') }} />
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
              onFocus={() => {
                setSearchFocused(true);
                setFiltersOpen(false);
              }}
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

      <View pointerEvents={searchOpen ? 'none' : 'auto'} style={{ flex: 1 }}>
      <View style={styles.sortRow}>
        {SORTS.map((item) => {
          const selected = sort === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setSort(item.id)}
              style={[
                styles.sortButton,
                {
                  borderColor: selected ? colors.accent : colors.border,
                  backgroundColor: selected ? colors.accent : 'transparent',
                },
              ]}
            >
              <FontAwesome
                name={item.icon}
                size={12}
                color={selected ? palette.darkBrown : colors.textSecondary}
              />
              <AppText
                variant="caption"
                numberOfLines={1}
                style={styles.sortLabel}
                color={selected ? palette.darkBrown : colors.text}
              >
                {t(`discover.sort.${item.id}`)}
              </AppText>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('discover.filters')}
          onPress={() => setFiltersOpen((open) => !open)}
          style={[
            styles.filterButton,
            {
              borderColor: filtersOpen ? colors.accent : colors.border,
              backgroundColor: filtersOpen ? colors.accent : 'transparent',
            },
          ]}
        >
          <FontAwesome
            name="sliders"
            size={14}
            color={filtersOpen ? palette.darkBrown : colors.textSecondary}
          />
        </Pressable>
      </View>

      <Modal
        visible={filtersOpen}
        transparent
        animationType={reduceMotion ? 'none' : 'fade'}
        onRequestClose={() => setFiltersOpen(false)}
      >
        <Pressable
          style={[styles.filterBackdrop, { backgroundColor: colors.overlay }]}
          onPress={() => setFiltersOpen(false)}
        >
        <Pressable
          style={[styles.filters, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => undefined}
        >
          <TextInput
            value={genre}
            onChangeText={setGenre}
            placeholder={t('discover.genre')}
            placeholderTextColor={colors.textMuted}
            style={[
              styles.search,
              {
                borderColor: colors.border,
                color: colors.text,
                backgroundColor: colors.surfaceElevated,
              },
            ]}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {RATINGS.map((value) => (
              <Pressable
                key={value || 'any'}
                onPress={() => setMinRating(value)}
                style={[styles.chip, chip(minRating === value)]}
              >
                <AppText variant="caption" color={minRating === value ? colors.primary : colors.text}>
                  {t(`discover.minRating.${value || 'any'}`)}
                </AppText>
              </Pressable>
            ))}
            {LANGS.map((value) => (
              <Pressable
                key={value || 'any-lang'}
                onPress={() => setLanguage(value)}
                style={[styles.chip, chip(language === value)]}
              >
                <AppText variant="caption" color={language === value ? colors.primary : colors.text}>
                  {t(`discover.lang.${value || 'any'}`)}
                </AppText>
              </Pressable>
            ))}
            <Pressable
              onPress={() => setEditorChoice((value) => !value)}
              style={[styles.chip, chip(editorChoice)]}
            >
              <AppText variant="caption" color={editorChoice ? colors.primary : colors.text}>
                {t('discover.editorChoice')}
              </AppText>
            </Pressable>
            <Pressable onPress={clearFilters} style={[styles.chip, chip(false)]}>
              <AppText variant="caption">{t('discover.clearFilters')}</AppText>
            </Pressable>
          </ScrollView>
        </Pressable>
        </Pressable>
      </Modal>

      {genre.trim() ? (
        <Pressable
          onPress={() => setGenre('')}
          style={styles.activeAuthor}
          accessibilityRole="button"
          accessibilityLabel={t('discover.clearFilters')}
        >
          <AppText variant="caption" color={colors.accent}>
            {t('home.fromGenre', { genre: genre.trim() })}
          </AppText>
        </Pressable>
      ) : null}

      {authorId ? (
        <Pressable onPress={() => { setAuthorId(null); setAuthorName(''); }} style={styles.activeAuthor}>
          <AppText variant="caption" color={colors.accent}>
            {t('discover.author')}: {authorName}
          </AppText>
        </Pressable>
      ) : null}

      {loading && books.length === 0 ? (
        <LoadingBlock />
      ) : (
        <FlatList
          key="discover-4"
          data={books}
          keyExtractor={(item) => String(item.id)}
          numColumns={4}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          columnWrapperStyle={books.length > 0 ? styles.row : undefined}
          onEndReached={() => {
            if (!loading && !last) load(page + 1, true);
          }}
          ListHeaderComponent={
            yearWinner ? (
              <Pressable
                onPress={() => router.push(`/book/${yearWinner.id}`)}
                style={[styles.nobel, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
              >
                <AppText variant="caption" color={colors.accent}>
                  {t('year.nobel', { year: searchedYear })}
                </AppText>
                <View style={styles.nobelBody}>
                  <BookCover uri={yearWinner.coverUrl} width={64} height={96} />
                  <View style={styles.nobelText}>
                    <AppText variant="bookTitle">{yearWinner.title}</AppText>
                    {yearLaureate ? (
                      <AppText color={colors.primary}>{yearLaureate}</AppText>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            ) : null
          }
          ListEmptyComponent={<EmptyState message={error ?? t('discover.empty')} />}
          renderItem={({ item }) => (
            <BookCard book={item} width={coverWidth} />
          )}
        />
      )}
      </View>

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
  search: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.body.fontSize,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.xs,
    paddingHorizontal: spacing.screen,
    marginBottom: spacing.sm,
  },
  sortButton: {
    flex: 1,
    minHeight: 44,
    minWidth: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
    paddingVertical: spacing.xs,
  },
  sortLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  filterButton: {
    width: 40,
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipScroll: {
    flexGrow: 0,
    maxHeight: 44,
    marginBottom: spacing.xs,
  },
  chips: {
    alignItems: 'center',
    paddingHorizontal: spacing.screen,
    gap: spacing.sm,
  },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.s12,
  },
  filterBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  filters: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderTopLeftRadius: radii.md,
    borderTopRightRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  activeAuthor: {
    paddingHorizontal: spacing.md,
  },
  nobel: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  nobelBody: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  nobelText: {
    flex: 1,
    gap: spacing.xs,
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
  list: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  row: {
    justifyContent: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  cell: {
    gap: spacing.xs,
  },
});
