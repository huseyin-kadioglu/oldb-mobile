import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  bulkShoppingAction,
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
import { Toast, type ToastTone } from '@/src/components/Toast';
import {
  AppText,
  BookCover,
  EmptyState,
  LoadingBlock,
  PrimaryButton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useDataRefresh } from '@/src/context/DataRefreshContext';
import { BookActivityStatus, type LibraryShelfId } from '@/src/domain/statuses';
import {
  isCurrentlyReading,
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
    readingStartedAt: book.readingStartedAt,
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
  const { generation, invalidate } = useDataRefresh();
  const { width } = useWindowDimensions();
  const coverWidth = coverWidthFor(width, 4, spacing.screen, spacing.sm);

  const params = useLocalSearchParams<{ shelf?: string | string[] }>();
  const requestedShelf = Array.isArray(params.shelf) ? params.shelf[0] : params.shelf;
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
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);

  const isShopping = shelf === 'shopping';

  useEffect(() => {
    if (
      requestedShelf === 'reading' ||
      requestedShelf === 'want' ||
      requestedShelf === 'completed' ||
      requestedShelf === 'library' ||
      requestedShelf === 'shopping' ||
      requestedShelf === 'dropped' ||
      requestedShelf === 'favorites'
    ) {
      setShelf(requestedShelf);
    }
  }, [requestedShelf]);

  useEffect(() => {
    if (isShopping) {
      setViewMode('list');
    } else {
      setSelectMode(false);
      setSelectedIds([]);
    }
  }, [isShopping]);

  const showToast = useCallback((message: string, tone: ToastTone = 'info') => {
    setToast({ message, tone });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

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
        .filter((book) =>
          isCurrentlyReading({
            currentPage: book.currentPage,
            readingStartedAt: book.readingStartedAt,
          })
        )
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

  const bumpRelated = useCallback(() => {
    invalidate(['home', 'library', 'profile', 'book', 'author']);
  }, [invalidate]);

  const reloadAndBump = useCallback(async () => {
    await loadHome();
    bumpRelated();
  }, [bumpRelated, loadHome]);

  useFocusEffect(
    useCallback(() => {
      loadHome();
    }, [loadHome, generation])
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
    readingStartedAt: book.readingStartedAt,
  });

  const toggleSelected = (bookId: number) => {
    setSelectedIds((current) =>
      current.includes(bookId)
        ? current.filter((id) => id !== bookId)
        : [...current, bookId]
    );
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds([]);
  };

  const shareShoppingList = async (ids?: number[]) => {
    const source = shelves.shopping ?? [];
    const pick =
      ids && ids.length > 0 ? source.filter((book) => ids.includes(book.id)) : source;
    if (pick.length === 0) {
      showToast(t('library.shopping.toastShareEmpty'), 'info');
      return;
    }
    const lines = pick.map((book) => {
      const author = book.authorName?.trim();
      return author ? `${book.title} — ${author}` : book.title ?? '';
    });
    const message = `${t('library.shopping.shareTitle')}\n\n${lines.join('\n')}`;
    try {
      await Share.share({ message, title: t('library.shopping.shareTitle') });
    } catch (e) {
      showToast(extractApiErrorMessage(e, t('library.shopping.toastError')), 'error');
    }
  };

  const runShoppingBulk = async (
    operation: 'TRANSFER_TO_LIBRARY' | 'REMOVE_FROM_SHOPPING'
  ) => {
    if (selectedIds.length === 0) {
      showToast(t('library.shopping.emptySelect'), 'info');
      return;
    }
    setBulkBusy(true);
    try {
      const result = await bulkShoppingAction({
        operation,
        bookIds: selectedIds,
      });
      await reloadAndBump();
      exitSelectMode();
      const transferred = result.transferred?.length ?? 0;
      const already = result.alreadyInLibrary?.length ?? 0;
      const removed = result.removedFromShopping?.length ?? 0;
      const skipped = result.skipped?.length ?? 0;
      if (operation === 'TRANSFER_TO_LIBRARY') {
        if (transferred > 0) {
          showToast(t('library.shopping.toastTransferred', { count: transferred }), 'success');
        } else if (already > 0) {
          showToast(t('library.shopping.toastAlreadyOwned', { count: already }), 'success');
        } else if (skipped > 0) {
          showToast(
            t('library.shopping.toastPartial', { ok: 0, skip: skipped }),
            'info'
          );
        } else {
          showToast(t('library.shopping.toastTransferred', { count: removed }), 'success');
        }
      } else {
        showToast(t('library.shopping.toastRemoved', { count: removed }), 'success');
      }
    } catch (e) {
      showToast(extractApiErrorMessage(e, t('library.shopping.toastError')), 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const confirmTransferToLibrary = () => {
    if (selectedIds.length === 0) {
      showToast(t('library.shopping.emptySelect'), 'info');
      return;
    }
    Alert.alert(
      t('library.shopping.confirmTransferTitle'),
      t('library.shopping.confirmTransferMessage', { count: selectedIds.length }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('library.shopping.confirm'),
          onPress: () => {
            void runShoppingBulk('TRANSFER_TO_LIBRARY');
          },
        },
      ]
    );
  };

  const confirmRemoveFromShopping = () => {
    if (selectedIds.length === 0) {
      showToast(t('library.shopping.emptySelect'), 'info');
      return;
    }
    Alert.alert(
      t('library.shopping.confirmRemoveTitle'),
      t('library.shopping.confirmRemoveMessage', { count: selectedIds.length }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('library.shopping.confirm'),
          style: 'destructive',
          onPress: () => {
            void runShoppingBulk('REMOVE_FROM_SHOPPING');
          },
        },
      ]
    );
  };

  const openQuickActions = (book: BookDto) => {
    if (selectMode) {
      toggleSelected(book.id);
      return;
    }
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
            await reloadAndBump();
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
            await reloadAndBump();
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
            await reloadAndBump();
          } catch (e) {
            setError(extractApiErrorMessage(e, t('common.error')));
          }
        },
      });
    }

    buttons.push({ text: t('common.cancel'), style: 'cancel' });
    Alert.alert(book.title, undefined, buttons);
  };

  const onBookPress = (book: BookDto) => {
    if (selectMode) {
      toggleSelected(book.id);
      return;
    }
    router.push(`/book/${book.id}`);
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
                {isShopping ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      selectMode
                        ? t('library.shopping.cancelSelect')
                        : t('library.shopping.select')
                    }
                    onPress={() => {
                      if (selectMode) exitSelectMode();
                      else setSelectMode(true);
                    }}
                    hitSlop={8}
                    style={styles.toolHit}
                  >
                    <FontAwesome
                      name={selectMode ? 'times' : 'check-square-o'}
                      size={16}
                      color={colors.accent}
                    />
                  </Pressable>
                ) : null}
                {isShopping && !selectMode ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('library.shopping.share')}
                    onPress={() => {
                      void shareShoppingList();
                    }}
                    hitSlop={8}
                    style={styles.toolHit}
                  >
                    <FontAwesome name="share-alt" size={15} color={colors.accent} />
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('library.sort')}
                  onPress={openSortMenu}
                  hitSlop={8}
                  style={styles.toolHit}
                >
                  <FontAwesome name="sort" size={16} color={colors.accent} />
                </Pressable>
                {!selectMode ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      viewMode === 'grid' ? t('library.viewList') : t('library.viewGrid')
                    }
                    onPress={() =>
                      setViewMode((current) => (current === 'grid' ? 'list' : 'grid'))
                    }
                    hitSlop={8}
                    style={styles.toolHit}
                  >
                    <FontAwesome
                      name={viewMode === 'grid' ? 'th-large' : 'bars'}
                      size={15}
                      color={colors.accent}
                    />
                  </Pressable>
                ) : null}
              </View>
            </View>
          }
          ListEmptyComponent={
            loading ? undefined : <EmptyState message={error ?? t('library.empty')} />
          }
          renderItem={({ item }) => {
            const selected = selectedIds.includes(item.id);
            if (viewMode === 'grid' && !selectMode) {
              return (
                <BookCard
                  book={item}
                  width={coverWidth}
                  hideAuthor
                  hideRating
                  onLongPress={() => openQuickActions(item)}
                />
              );
            }
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={selectMode ? { selected } : undefined}
                onPress={() => onBookPress(item)}
                onLongPress={() => {
                  if (isShopping && !selectMode) {
                    setSelectMode(true);
                    setSelectedIds([item.id]);
                    return;
                  }
                  openQuickActions(item);
                }}
                style={({ pressed }) => [
                  styles.listRow,
                  {
                    opacity: pressed ? 0.72 : 1,
                    borderColor: selected ? colors.accent : 'transparent',
                  },
                  selectMode ? styles.listRowSelect : null,
                ]}
              >
                {selectMode ? (
                  <View
                    style={[
                      styles.check,
                      {
                        borderColor: selected ? colors.accent : colors.border,
                        backgroundColor: selected ? colors.accent : 'transparent',
                      },
                    ]}
                  >
                    {selected ? (
                      <FontAwesome name="check" size={11} color="#111" />
                    ) : null}
                  </View>
                ) : null}
                <BookCover uri={item.coverUrl} width={40} height={60} />
                <View style={styles.listMeta}>
                  <AppText numberOfLines={2}>{item.title}</AppText>
                  {item.authorName ? (
                    <AppText
                      variant="caption"
                      color={colors.textSecondary}
                      numberOfLines={1}
                    >
                      {item.authorName}
                    </AppText>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}

      {isShopping && selectMode ? (
        <View
          style={[
            styles.bulkBar,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom, spacing.sm),
            },
          ]}
        >
          <AppText variant="caption" color={colors.textSecondary}>
            {t('library.shopping.selectedCount', { count: selectedIds.length })}
          </AppText>
          <View style={styles.bulkActions}>
            <Pressable
              accessibilityRole="button"
              disabled={bulkBusy}
              onPress={confirmTransferToLibrary}
              style={styles.bulkHit}
            >
              <FontAwesome name="book" size={14} color={colors.accent} />
              <AppText variant="caption" color={colors.accent}>
                {t('library.shopping.addToLibrary')}
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={bulkBusy}
              onPress={confirmRemoveFromShopping}
              style={styles.bulkHit}
            >
              <FontAwesome name="trash-o" size={14} color={colors.danger} />
              <AppText variant="caption" color={colors.danger}>
                {t('library.shopping.removeSelected')}
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={bulkBusy}
              onPress={() => {
                void shareShoppingList(selectedIds);
              }}
              style={styles.bulkHit}
            >
              <FontAwesome name="share-alt" size={14} color={colors.accent} />
              <AppText variant="caption" color={colors.accent}>
                {t('library.shopping.share')}
              </AppText>
            </Pressable>
          </View>
        </View>
      ) : null}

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
        onSaved={reloadAndBump}
      />

      <Toast
        message={toast?.message ?? null}
        tone={toast?.tone}
        onDismiss={dismissToast}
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
  listRowSelect: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    marginBottom: 2,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listMeta: {
    flex: 1,
    gap: 2,
  },
  bulkBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  bulkActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  bulkHit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 36,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
});
