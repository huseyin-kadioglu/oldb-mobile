import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getDiscoverBooks, getSearchSuggestions } from '@/src/api/apiService';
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
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { coverWidthFor } from '@/src/storage/gridColumns';
import i18n from '@/src/i18n';
import { radii, spacing, typography } from '@/src/theme';

function formatRating(value: number): string {
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

const SORTS = [
  'mostRead',
  'highestRating',
  'mostFavorited',
  'newest',
  'yearDesc',
  'yearAsc',
  'titleAsc',
  'titleDesc',
] as const;

const RATINGS = ['', '3', '4'] as const;
const LANGS = ['', 'tur', 'eng'] as const;

export default function DiscoverScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const coverWidth = coverWidthFor(width, 4, spacing.md, spacing.sm);

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sort, setSort] = useState<(typeof SORTS)[number]>('mostRead');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [genre, setGenre] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [authorId, setAuthorId] = useState<number | null>(null);
  const [minRating, setMinRating] = useState<(typeof RATINGS)[number]>('');
  const [language, setLanguage] = useState<(typeof LANGS)[number]>('');
  const [editorChoice, setEditorChoice] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestions | null>(null);

  const [books, setBooks] = useState<BookDto[]>([]);
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(id);
  }, [query]);

  const load = useCallback(
    async (pageIndex: number, append: boolean) => {
      setError(null);
      if (!append) setLoading(true);
      try {
        const result = await getDiscoverBooks({
          q: debounced || undefined,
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
    [authorId, authorName, debounced, editorChoice, genre, language, minRating, sort, t]
  );

  useEffect(() => {
    load(0, false);
  }, [load]);

  useEffect(() => {
    if (debounced.length < 2) {
      setSuggestions(null);
      return;
    }
    const controller = new AbortController();
    getSearchSuggestions(debounced, { signal: controller.signal })
      .then(setSuggestions)
      .catch(() => setSuggestions(null));
    return () => controller.abort();
  }, [debounced]);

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

  const showingSuggestions = !!(
    suggestions && (suggestions.books?.length || suggestions.authors?.length)
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.searchWrap}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('discover.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.search,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
          autoCapitalize="none"
          returnKeyType="search"
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
      >
        {SORTS.map((id) => (
          <Pressable
            key={id}
            onPress={() => setSort(id)}
            style={[styles.chip, chip(sort === id)]}
          >
            <AppText
              variant="caption"
              color={sort === id ? colors.primary : colors.text}
            >
              {t(`discover.sort.${id}`)}
            </AppText>
          </Pressable>
        ))}
        <Pressable onPress={() => setFiltersOpen((open) => !open)} style={[styles.chip, chip(filtersOpen)]}>
          <AppText variant="caption" color={filtersOpen ? colors.primary : colors.text}>
            {t('discover.filters')}
          </AppText>
        </Pressable>
      </ScrollView>

      {filtersOpen ? (
        <View style={styles.filters}>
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
        </View>
      ) : null}

      {authorId ? (
        <Pressable onPress={() => { setAuthorId(null); setAuthorName(''); }} style={styles.activeAuthor}>
          <AppText variant="caption" color={colors.accent}>
            {t('discover.author')}: {authorName}
          </AppText>
        </Pressable>
      ) : null}

      {showingSuggestions && suggestions ? (
        <ScrollView
          style={[styles.suggest, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
          contentContainerStyle={styles.suggestContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {suggestions.books?.length ? (
            <View style={styles.suggestBlock}>
              <AppText variant="sectionTitle">{t('discover.books')}</AppText>
              {suggestions.books
                .filter((book, index, list) => list.findIndex((item) => item.id === book.id) === index)
                .slice(0, 6)
                .map((book) => {
                const rating = Number(book.averageRating ?? 0);
                const rated = Number(book.ratingCount ?? 0) > 0 && rating > 0;
                return (
                  <Pressable
                    key={book.id}
                    style={styles.suggestRow}
                    onPress={() =>
                      router.push({ pathname: '/book/[id]', params: { id: String(book.id) } })
                    }
                  >
                    <BookCover uri={book.coverUrl} width={36} height={54} />
                    <View style={styles.suggestText}>
                      <AppText numberOfLines={1}>{book.title}</AppText>
                      {book.authorName ? (
                        <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                          {book.authorName}
                        </AppText>
                      ) : null}
                      {rated ? (
                        <AppText variant="caption" color={colors.accent}>
                          {t('discover.ratingValue', { rating: formatRating(rating) })}
                        </AppText>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {suggestions.authors?.length ? (
            <View style={styles.suggestBlock}>
              <AppText variant="sectionTitle">{t('discover.authors')}</AppText>
              {suggestions.authors.slice(0, 6).map((author) => {
                const portrait = resolveMediaUrl(author.imageUrl);
                return (
                  <Pressable
                    key={author.id}
                    style={styles.suggestRow}
                    onPress={() =>
                      router.push({
                        pathname: '/author/[id]',
                        params: { id: String(author.id) },
                      })
                    }
                  >
                    <View style={[styles.portrait, { borderColor: colors.accent, backgroundColor: colors.surface }]}>
                      {portrait ? (
                        <Image source={{ uri: portrait }} style={styles.portraitImage} contentFit="cover" />
                      ) : (
                        <AppText variant="caption">{author.name?.slice(0, 1)}</AppText>
                      )}
                    </View>
                    <AppText numberOfLines={1}>{author.name}</AppText>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </ScrollView>
      ) : null}

      {debounced.length >= 2 && !showingSuggestions ? (
        <EmptyState message={error ?? t('discover.empty')} />
      ) : null}
      {debounced.length < 2 && loading && books.length === 0 ? (
        <LoadingBlock />
      ) : debounced.length < 2 ? (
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
          ListEmptyComponent={<EmptyState message={error ?? t('discover.empty')} />}
          renderItem={({ item }) => <BookCard book={item} width={coverWidth} />}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.s12,
    marginBottom: spacing.md,
  },
  search: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.body.fontSize,
  },
  chipScroll: {
    flexGrow: 0,
    maxHeight: 48,
    marginBottom: spacing.md,
  },
  chips: {
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  chip: {
    height: 32,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
  },
  filters: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  activeAuthor: {
    paddingHorizontal: spacing.md,
  },
  suggest: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    maxHeight: 360,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
  },
  suggestContent: {
    padding: spacing.md,
    gap: spacing.lg,
  },
  suggestBlock: {
    gap: spacing.s12,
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
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  row: {
    justifyContent: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  cell: {
    gap: spacing.xs,
  },
});
