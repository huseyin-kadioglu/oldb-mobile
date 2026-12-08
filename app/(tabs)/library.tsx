import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getProfileBookList, getProfileSummary } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { BookCard } from '@/src/components/BookCard';
import { CurrentlyReadingCard } from '@/src/components/CurrentlyReadingCard';
import {
  AppText,
  EmptyState,
  LoadingBlock,
  PrimaryButton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { coverWidthFor } from '@/src/storage/gridColumns';
import { LibraryShelfId } from '@/src/domain/statuses';
import {
  readingBookId,
  type BookDto,
  type ContinueReadingBook,
} from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

const CATEGORIES: {
  id: LibraryShelfId;
  icon: React.ComponentProps<typeof FontAwesome>['name'];
}[] = [
  { id: 'library', icon: 'book' },
  { id: 'want', icon: 'bookmark' },
  { id: 'completed', icon: 'check' },
  { id: 'favorites', icon: 'heart' },
  { id: 'shopping', icon: 'shopping-cart' },
  { id: 'dropped', icon: 'times' },
];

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

export default function LibraryScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated } = useAuth();
  const { width } = useWindowDimensions();
  const coverWidth = coverWidthFor(width, 4, spacing.screen, spacing.sm);
  const categoryWidth = Math.floor((width - spacing.screen * 2 - spacing.sm * 2) / 3);

  const [shelf, setShelf] = useState<LibraryShelfId>('library');
  const [shelves, setShelves] = useState<Partial<Record<LibraryShelfId, BookDto[]>>>({});
  const [reading, setReading] = useState<BookDto[]>([]);
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      const next: Partial<Record<LibraryShelfId, BookDto[]>> = {
        want,
        completed: uniqueBooks(Array.isArray(completed) ? completed : []),
        library: uniqueBooks(Array.isArray(owned) ? owned : []),
        shopping: uniqueBooks(Array.isArray(shopping) ? shopping : []),
        dropped: uniqueBooks(Array.isArray(dropped) ? dropped : []),
        favorites: uniqueBooks(Array.isArray(favorites) ? favorites : []),
      };
      setReading(readingBooks);
      setRatings(nextRatings);
      setShelves(next);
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

  const books = (shelves[shelf] ?? []).map((book) =>
    ratings[book.id] ? { ...book, rating: ratings[book.id] } : book
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {loading && books.length === 0 && reading.length === 0 ? (
        <LoadingBlock />
      ) : (
        <FlatList
          data={books}
          keyExtractor={(item) => String(item.id)}
          numColumns={4}
          keyboardDismissMode="on-drag"
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + spacing.xl },
          ]}
          columnWrapperStyle={books.length > 0 ? styles.row : undefined}
          ListHeaderComponent={
            <View style={styles.header}>
              {reading.map((book) => (
                <CurrentlyReadingCard
                  key={book.id}
                  plain
                  book={book}
                  onPressBook={() => router.push(`/book/${book.id}`)}
                />
              ))}
              <View style={styles.categories}>
                {CATEGORIES.map(({ id, icon }) => {
                  const selected = shelf === id;
                  return (
                    <Pressable
                      key={id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setShelf(id)}
                      style={({ pressed }) => [
                        styles.category,
                        {
                          width: categoryWidth,
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: colors.surface,
                          opacity: pressed ? 0.72 : 1,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.iconWell,
                          {
                            borderColor: selected ? colors.primary : colors.border,
                            backgroundColor: colors.surfaceElevated,
                          },
                        ]}
                      >
                        <FontAwesome
                          name={icon}
                          size={13}
                          color={selected ? colors.primary : colors.textSecondary}
                        />
                      </View>
                      <View style={styles.categoryCopy}>
                        <AppText
                          variant="caption"
                          numberOfLines={1}
                          color={selected ? colors.primary : colors.text}
                        >
                          {t(`library.shelves.${id}`)}
                        </AppText>
                        <AppText variant="caption" color={colors.textSecondary}>
                          {shelves[id]?.length ?? 0}
                        </AppText>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <AppText variant="sectionTitle">
                {t('library.shelfCount', {
                  label: t(`library.shelves.${shelf}`),
                  count: books.length,
                })}
              </AppText>
            </View>
          }
          ListEmptyComponent={
            loading ? undefined : <EmptyState message={error ?? t('library.empty')} />
          }
          renderItem={({ item }) => (
            <BookCard book={item} width={coverWidth} preferUserRating />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
  },
  header: {
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  category: {
    minHeight: 52,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconWell: {
    width: 28,
    height: 28,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryCopy: {
    flex: 1,
    gap: 1,
  },
  row: {
    justifyContent: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
});
