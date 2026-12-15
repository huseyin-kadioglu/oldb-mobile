import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  createUserActivity,
  getProfileBookList,
  getProfileSummary,
  toggleShelfStatus,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { BookCard } from '@/src/components/BookCard';
import {
  COLLECTION_SHELVES,
  READING_SHELVES,
  ShelfPickerSheet,
} from '@/src/components/ShelfPickerSheet';
import { ProgressModal } from '@/src/components/ProgressModal';
import {
  AppText,
  BookCover,
  EmptyState,
  LoadingBlock,
  PrimaryButton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { BookActivityStatus, type LibraryShelfId } from '@/src/domain/statuses';
import {
  readingBookId,
  type BookDto,
  type ContinueReadingBook,
} from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { coverWidthFor } from '@/src/storage/gridColumns';
import { radii, spacing, typography } from '@/src/theme';

type SortId = 'titleAsc' | 'titleDesc' | 'authorAsc';
type ViewMode = 'grid' | 'list';

const SHELF_ACTION: Record<LibraryShelfId, string> = {
  library: BookActivityStatus.LIBRARY,
  shopping: BookActivityStatus.SHOPPING,
  favorites: BookActivityStatus.FAVOURITE,
  reading: BookActivityStatus.READLIST,
  want: BookActivityStatus.READLIST,
  completed: BookActivityStatus.READ,
  dropped: BookActivityStatus.DROPPED,
};

function uniqueBooks(books: BookDto[]): BookDto[] {
  const seen = new Set<number>();
  const next: BookDto[] = [];
  for (const book of books) {
    if (book?.id == null || seen.has(book.id)) continue;
    seen.add(book.id);
    next.push(book);
  }
  return next;
}

function fromReading(book: ContinueReadingBook): BookDto | null {
  const id = readingBookId(book);
  if (id == null) return null;
  return {
    id,
    title: book.title,
    authorName: book.authorName ?? undefined,
    authorId: book.authorId ?? undefined,
    coverUrl: book.coverUrl,
    pageCount: book.pageCount,
    currentPage: book.currentPage,
  };
}

function sortBooks(books: BookDto[], sort: SortId): BookDto[] {
  const next = [...books];
  next.sort((a, b) => {
    const titleA = (a.title ?? '').localeCompare(b.title ?? '', undefined, {
      sensitivity: 'base',
    });
    const authorA = (a.authorName ?? '').localeCompare(b.authorName ?? '', undefined, {
      sensitivity: 'base',
    });
    if (sort === 'titleDesc') return -titleA || authorA;
    if (sort === 'authorAsc') return authorA || titleA;
    return titleA || authorA;
  });
  return next;
}

function matchesQuery(book: BookDto, query: string): boolean {
  if (!query) return true;
  const haystack = `${book.title ?? ''} ${book.authorName ?? ''}`.toLocaleLowerCase();
  return haystack.includes(query);
}

export default function LibraryScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated } = useAuth();
  const { width } = useWindowDimensions();
  const coverWidth = coverWidthFor(width, 4, spacing.screen, spacing.sm);

  const [shelf, setShelf] = useState<LibraryShelfId>('library');
  const [shelves, setShelves] = useState<Partial<Record<LibraryShelfId, BookDto[]>>>({});
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [shelfOpen, setShelfOpen] = useState(false);
  const [sort, setSort] = useState<SortId>('titleAsc');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [progressBook, setProgressBook] = useState<ContinueReadingBook | null>(null);

  const loadHome = useCallback(async () => {
    if (!isAuthenticated || !user?.username) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const username = user.username;
      const [summary, readlist, completed, owned, shopping, dropped, favorites] =
        await Promise.all([
          getProfileSummary(),
          getProfileBookList(username, 'readlist'),
          getProfileBookList(username, 'read'),
          getProfileBookList(username, 'library'),
          getProfileBookList(username, 'shopping'),
          getProfileBookList(username, 'dropped'),
          getProfileBookList(username, 'favorites'),
        ]);
      const readingBooks = (summary.continueReading ?? [])
        .filter((book) => (book.currentPage ?? 0) > 0)
        .map(fromReading)
        .filter((book): book is BookDto => book != null);
      const readingIds = new Set(readingBooks.map((book) => book.id));
      const nextRatings: Record<number, number> = {};
      for (const review of summary.reviews ?? []) {
        if (review.bookId && (review.rating ?? 0) > 0) {
          nextRatings[review.bookId] = Number(review.rating);
        }
      }
      const want = uniqueBooks(
        (Array.isArray(readlist) ? readlist : []).filter((book) => !readingIds.has(book.id))
      );
      setRatings(nextRatings);
      setShelves({
        reading: uniqueBooks(readingBooks),
        want,
        completed: uniqueBooks(Array.isArray(completed) ? completed : []),
        library: uniqueBooks(Array.isArray(owned) ? owned : []),
        shopping: uniqueBooks(Array.isArray(shopping) ? shopping : []),
        dropped: uniqueBooks(Array.isArray(dropped) ? dropped : []),
        favorites: uniqueBooks(Array.isArray(favorites) ? favorites : []),
      });
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, t, user?.username]);

  useFocusEffect(
    useCallback(() => {
      loadHome();
    }, [loadHome])
  );

  const counts = useMemo(() => {
    const next: Partial<Record<LibraryShelfId, number>> = {};
    for (const option of [...COLLECTION_SHELVES, ...READING_SHELVES]) {
      next[option.id] = shelves[option.id]?.length ?? 0;
    }
    return next;
  }, [shelves]);

  const books = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const source = (shelves[shelf] ?? [])
      .map((book) => (ratings[book.id] ? { ...book, rating: ratings[book.id] } : book))
      .filter((book) => matchesQuery(book, q));
    return sortBooks(source, sort);
  }, [query, ratings, shelf, shelves, sort]);

  const openSortMenu = () => {
    Alert.alert(t('library.sort'), undefined, [
      {
        text: t('library.sortOptions.titleAsc'),
        onPress: () => setSort('titleAsc'),
      },
      {
        text: t('library.sortOptions.titleDesc'),
        onPress: () => setSort('titleDesc'),
      },
      {
        text: t('library.sortOptions.authorAsc'),
        onPress: () => setSort('authorAsc'),
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  };

  const toContinueBook = (book: BookDto): ContinueReadingBook => ({
    bookId: book.id,
    id: book.id,
    title: book.title,
    authorName: book.authorName,
    authorId: book.authorId,
    coverUrl: book.coverUrl,
    pageCount: book.pageCount,
    currentPage: book.currentPage ?? 0,
  });

  const openQuickActions = (book: BookDto) => {
    const favorited = (shelves.favorites ?? []).some((item) => item.id === book.id);
    const buttons: {
      text: string;
      style?: 'cancel' | 'destructive';
      onPress?: () => void;
    }[] = [
      {
        text: t('library.actions.open'),
        onPress: () => router.push(`/book/${book.id}`),
      },
      {
        text: t('home.updateProgress'),
        onPress: () => setProgressBook(toContinueBook(book)),
      },
      {
        text: t('book.markRead'),
        onPress: async () => {
          try {
            await createUserActivity({
              bookId: book.id,
              authorId: book.authorId,
              status: BookActivityStatus.READ,
            });
            await loadHome();
          } catch (e) {
            setError(extractApiErrorMessage(e, t('common.error')));
          }
        },
      },
      {
        text: favorited ? t('book.unfavorite') : t('book.favorite'),
        onPress: async () => {
          try {
            await toggleShelfStatus({
              bookId: book.id,
              authorId: book.authorId,
              actionType: BookActivityStatus.FAVOURITE,
            });
            await loadHome();
          } catch (e) {
            setError(extractApiErrorMessage(e, t('common.error')));
          }
        },
      },
    ];

    if (shelf !== 'favorites') {
      buttons.push({
        text: t('library.actions.removeFromShelf'),
        style: 'destructive',
        onPress: async () => {
          try {
            await toggleShelfStatus({
              bookId: book.id,
              authorId: book.authorId,
              actionType: SHELF_ACTION[shelf],
            });
            await loadHome();
          } catch (e) {
            setError(extractApiErrorMessage(e, t('common.error')));
          }
        },
      });
    }

    buttons.push({ text: t('common.cancel'), style: 'cancel' });
    Alert.alert(book.title, undefined, buttons);
  };

  if (!isAuthenticated) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <AppText color={colors.textSecondary}>{t('auth.loginRequired')}</AppText>
        <PrimaryButton
          label={t('auth.login')}
          onPress={() => router.push('/(auth)/login')}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.searchWrap}>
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
            value={query}
            onChangeText={setQuery}
            placeholder={t('library.searchPlaceholder')}
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {query.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setQuery('')}
              hitSlop={8}
              style={styles.iconHit}
            >
              <FontAwesome name="times" size={14} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {loading && books.length === 0 ? (
        <LoadingBlock />
      ) : (
        <FlatList
          key={viewMode}
          data={books}
          keyExtractor={(item) => String(item.id)}
          numColumns={viewMode === 'grid' ? 4 : 1}
          keyboardDismissMode="on-drag"
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + spacing.xl },
          ]}
          columnWrapperStyle={
            viewMode === 'grid' && books.length > 0 ? styles.row : undefined
          }
          ListHeaderComponent={
            <View style={styles.header}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('library.selectShelf')}
                onPress={() => setShelfOpen(true)}
                style={({ pressed }) => [
                  styles.shelfTitle,
                  { opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <View style={styles.shelfTitleRow}>
                  <AppText variant="sectionTitle" numberOfLines={1} style={styles.shelfName}>
                    {t(`library.shelves.${shelf}`)}
                  </AppText>
                  <FontAwesome name="chevron-down" size={12} color={colors.accent} />
                </View>
                <AppText variant="caption" color={colors.textSecondary}>
                  {t('library.bookCount', { count: books.length })}
                </AppText>
              </Pressable>

              <View style={styles.tools}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('library.sort')}
                  onPress={openSortMenu}
                  hitSlop={8}
                  style={styles.toolHit}
                >
                  <FontAwesome name="sort" size={16} color={colors.accent} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    viewMode === 'grid' ? t('library.viewList') : t('library.viewGrid')
                  }
                  onPress={() => setViewMode((current) => (current === 'grid' ? 'list' : 'grid'))}
                  hitSlop={8}
                  style={styles.toolHit}
                >
                  <FontAwesome
                    name={viewMode === 'grid' ? 'th-large' : 'bars'}
                    size={15}
                    color={colors.accent}
                  />
                </Pressable>
              </View>
            </View>
          }
          ListEmptyComponent={
            loading ? undefined : <EmptyState message={error ?? t('library.empty')} />
          }
          renderItem={({ item }) =>
            viewMode === 'grid' ? (
              <BookCard
                book={item}
                width={coverWidth}
                hideAuthor
                hideRating
                onLongPress={() => openQuickActions(item)}
              />
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/book/${item.id}`)}
                onLongPress={() => openQuickActions(item)}
                style={({ pressed }) => [
                  styles.listRow,
                  { opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <BookCover uri={item.coverUrl} width={40} height={60} />
                <View style={styles.listMeta}>
                  <AppText numberOfLines={2}>{item.title}</AppText>
                  {item.authorName ? (
                    <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                      {item.authorName}
                    </AppText>
                  ) : null}
                </View>
              </Pressable>
            )
          }
        />
      )}

      <ShelfPickerSheet
        visible={shelfOpen}
        selected={shelf}
        counts={counts}
        onSelect={setShelf}
        onClose={() => setShelfOpen(false)}
      />

      <ProgressModal
        visible={!!progressBook}
        book={progressBook}
        onClose={() => setProgressBook(null)}
        onSaved={loadHome}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  searchWrap: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  searchField: {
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
  list: {
    paddingHorizontal: spacing.screen,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  shelfTitle: {
    flex: 1,
    gap: 2,
  },
  shelfTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  shelfName: {
    flexShrink: 1,
  },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: 4,
  },
  toolHit: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    justifyContent: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    paddingVertical: spacing.sm,
  },
  listMeta: {
    flex: 1,
    gap: 2,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
});
