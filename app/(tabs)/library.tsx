import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getProfileBookList, getProfileSummary } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { BookCard } from '@/src/components/BookCard';
import {
  AppText,
  EmptyState,
  LoadingBlock,
  PrimaryButton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { LibraryShelfId, SHELF_TO_LIST_TYPE } from '@/src/domain/statuses';
import {
  readingBookId,
  type BookDto,
  type ContinueReadingBook,
} from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { coverWidthFor } from '@/src/storage/gridColumns';
import { radii, spacing } from '@/src/theme';

const SHELVES: LibraryShelfId[] = [
  'reading',
  'want',
  'completed',
  'library',
  'shopping',
  'dropped',
  'favorites',
];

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

export default function LibraryScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const { width } = useWindowDimensions();
  const coverWidth = coverWidthFor(width, 4, spacing.md, spacing.sm);

  const [shelf, setShelf] = useState<LibraryShelfId>('reading');
  const [books, setBooks] = useState<BookDto[]>([]);
  const [counts, setCounts] = useState<Partial<Record<LibraryShelfId, number>>>({});
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listType = SHELF_TO_LIST_TYPE[shelf];

  const load = useCallback(async () => {
    if (!isAuthenticated || !user?.username) {
      setBooks([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (shelf === 'reading' || shelf === 'want') {
        const [summary, readlist] = await Promise.all([
          getProfileSummary(),
          getProfileBookList(user.username, 'readlist'),
        ]);
        const reading = (summary.continueReading ?? [])
          .filter((book) => (book.currentPage ?? 0) > 0)
          .map(fromReading)
          .filter((book): book is BookDto => book != null);
        const readingIds = new Set(reading.map((book) => book.id));
        if (shelf === 'reading') {
          setBooks(reading);
        } else {
          const list = Array.isArray(readlist) ? readlist : [];
          setBooks(list.filter((book) => !readingIds.has(book.id)));
        }
      } else {
        const data = await getProfileBookList(user.username, listType);
        setBooks(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
      setBooks([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.username, listType, shelf, t]);

  const loadCounts = useCallback(async () => {
    if (!isAuthenticated || !user?.username) return;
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
      const readingIds = new Set(
        (summary.continueReading ?? [])
          .filter((book) => (book.currentPage ?? 0) > 0)
          .map((book) => readingBookId(book))
          .filter((id): id is number => id != null)
      );
      const readlistBooks = Array.isArray(readlist) ? readlist : [];
      const nextRatings: Record<number, number> = {};
      for (const review of summary.reviews ?? []) {
        if (review.bookId && (review.rating ?? 0) > 0) {
          nextRatings[review.bookId] = Number(review.rating);
        }
      }
      setRatings(nextRatings);
      setCounts({
        reading: readingIds.size,
        want: readlistBooks.filter((book) => !readingIds.has(book.id)).length,
        completed: Array.isArray(completed) ? completed.length : 0,
        library: Array.isArray(owned) ? owned.length : 0,
        shopping: Array.isArray(shopping) ? shopping.length : 0,
        dropped: Array.isArray(dropped) ? dropped.length : 0,
        favorites: Array.isArray(favorites) ? favorites.length : 0,
      });
    } catch {
      // Shelf contents still load on their own.
    }
  }, [isAuthenticated, user?.username]);

  useFocusEffect(
    useCallback(() => {
      load();
      loadCounts();
    }, [load, loadCounts])
  );

  const chips = useMemo(
    () =>
      SHELVES.map((id) => {
        const selected = shelf === id;
        return (
          <Pressable
            key={id}
            onPress={() => setShelf(id)}
            style={[
              styles.chip,
              {
                borderColor: selected ? colors.accent : colors.border,
                backgroundColor: colors.surfaceElevated,
              },
            ]}
          >
            <AppText variant="caption" color={selected ? colors.primary : colors.text}>
              {counts[id] == null
                ? t(`library.shelves.${id}`)
                : t('library.chipCount', {
                    label: t(`library.shelves.${id}`),
                    count: counts[id],
                  })}
            </AppText>
          </Pressable>
        );
      }),
    [shelf, colors, t, counts]
  );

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
      <View style={styles.toolbar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
          contentContainerStyle={styles.chips}
        >
          {chips}
        </ScrollView>
      </View>
      <AppText variant="caption" color={colors.textSecondary} style={styles.count}>
        {t('library.shelfCount', {
          label: t(`library.shelves.${shelf}`),
          count: books.length,
        })}
      </AppText>

      {loading ? (
        <LoadingBlock />
      ) : (
        <FlatList
          key="library-4"
          data={books.map((book) =>
            ratings[book.id] ? { ...book, rating: ratings[book.id] } : book
          )}
          keyExtractor={(item) => String(item.id)}
          numColumns={4}
          contentContainerStyle={styles.list}
          columnWrapperStyle={books.length > 0 ? styles.row : undefined}
          ListEmptyComponent={
            <EmptyState message={error ?? t('library.empty')} />
          }
          renderItem={({ item }) => (
            <BookCard
              book={item}
              width={coverWidth}
              preferUserRating
              showProgress={shelf === 'reading'}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.s12,
    paddingRight: spacing.md,
  },
  chipScroll: {
    flexGrow: 0,
    maxHeight: 44,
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
  count: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  list: {
    paddingHorizontal: spacing.md,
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
});
