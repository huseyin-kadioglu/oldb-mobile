import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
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
import { ProgressModal } from '@/src/components/ProgressModal';
import { Toast, type ToastTone } from '@/src/components/Toast';
import {
  AppText,
  EmptyState,
  LoadingBlock,
  PrimaryButton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useDataRefresh } from '@/src/context/DataRefreshContext';
import { BookActivityStatus, type LibraryShelfId } from '@/src/domain/statuses';
import { type BookDto, type ContinueReadingBook } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { coverWidthFor } from '@/src/storage/gridColumns';
import {
  LIBRARY_SHELF_ICONS,
  LIBRARY_SHELF_ORDER,
  loadOpenShelves,
  saveOpenShelves,
} from '@/src/storage/libraryShelves';
import { radii, spacing, typography } from '@/src/theme';

type SortId = 'titleAsc' | 'titleDesc' | 'authorAsc';

const GRID_COLUMNS = 6;
const GRID_GAP = spacing.xs;
const GRID_PREVIEW_LIMIT = 24;
const GRID_MAX_COVER = 96;

const SHELF_ACTION: Partial<Record<LibraryShelfId, string>> = {
  library: BookActivityStatus.LIBRARY,
  shopping: BookActivityStatus.SHOPPING,
  completed: BookActivityStatus.READ,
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
  // Phones: exactly 6 columns. Wide web/tablet screens: cap the cover so it stays compact.
  const coverWidth = Math.min(
    coverWidthFor(width, GRID_COLUMNS, spacing.screen, GRID_GAP),
    GRID_MAX_COVER
  );

  const params = useLocalSearchParams<{ shelf?: string | string[] }>();
  const requestedShelf = Array.isArray(params.shelf) ? params.shelf[0] : params.shelf;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const sectionY = useRef<Partial<Record<LibraryShelfId, number>>>({});
  const [openShelves, setOpenShelves] = useState<LibraryShelfId[]>([]);
  const [openLoaded, setOpenLoaded] = useState(false);
  const [expandedAll, setExpandedAll] = useState<LibraryShelfId[]>([]);
  const [scrollTarget, setScrollTarget] = useState<LibraryShelfId | null>(null);
  const [layoutTick, setLayoutTick] = useState(0);
  const [shelves, setShelves] = useState<Partial<Record<LibraryShelfId, BookDto[]>>>({});
  const [ratings, setRatings] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortId>('titleAsc');
  const [progressBook, setProgressBook] = useState<ContinueReadingBook | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);

  const shoppingOpen = openShelves.includes('shopping');

  useEffect(() => {
    let mounted = true;
    loadOpenShelves().then((saved) => {
      if (!mounted) return;
      setOpenShelves(saved);
      setOpenLoaded(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!openLoaded) return;
    saveOpenShelves(openShelves);
  }, [openLoaded, openShelves]);

  useEffect(() => {
    if (!openLoaded) return;
    if (
      requestedShelf === 'completed' ||
      requestedShelf === 'library' ||
      requestedShelf === 'shopping'
    ) {
      const id = requestedShelf;
      setOpenShelves((current) => (current.includes(id) ? current : [...current, id]));
      setScrollTarget(id);
    }
  }, [openLoaded, requestedShelf]);

  useEffect(() => {
    if (!scrollTarget || loading) return;
    const y = sectionY.current[scrollTarget];
    if (y == null) return;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.sm), animated: true });
    setScrollTarget(null);
  }, [layoutTick, loading, scrollTarget]);

  useEffect(() => {
    if (!shoppingOpen) {
      setSelectMode(false);
      setSelectedIds([]);
    }
  }, [shoppingOpen]);

  const toggleShelf = useCallback((id: LibraryShelfId) => {
    setOpenShelves((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }, []);

  const toggleExpandedAll = useCallback((id: LibraryShelfId) => {
    setExpandedAll((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }, []);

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
      // Favorites are not a shelf here, but long-press needs to know the favorite state.
      const [summary, completed, owned, shopping, favorites] = await Promise.all([
        getProfileSummary(),
        getProfileBookList(username, 'read'),
        getProfileBookList(username, 'library'),
        getProfileBookList(username, 'shopping'),
        getProfileBookList(username, 'favorites'),
      ]);
      const nextRatings: Record<number, number> = {};
      for (const review of summary.reviews ?? []) {
        if (review.bookId && (review.rating ?? 0) > 0) {
          nextRatings[review.bookId] = Number(review.rating);
        }
      }
      setRatings(nextRatings);
      setShelves({
        completed: uniqueBooks(Array.isArray(completed) ? completed : []),
        library: uniqueBooks(Array.isArray(owned) ? owned : []),
        shopping: uniqueBooks(Array.isArray(shopping) ? shopping : []),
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
    for (const id of LIBRARY_SHELF_ORDER) {
      next[id] = shelves[id]?.length ?? 0;
    }
    return next;
  }, [shelves]);

  const searching = query.trim().length > 0;

  const visibleShelves = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const next: Partial<Record<LibraryShelfId, BookDto[]>> = {};
    for (const id of LIBRARY_SHELF_ORDER) {
      const source = (shelves[id] ?? [])
        .map((book) => (ratings[book.id] ? { ...book, rating: ratings[book.id] } : book))
        .filter((book) => matchesQuery(book, q));
      next[id] = sortBooks(source, sort);
    }
    return next;
  }, [query, ratings, shelves, sort]);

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

  const openQuickActions = (book: BookDto, shelf: LibraryShelfId) => {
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

    const shelfAction = SHELF_ACTION[shelf];
    if (shelfAction) {
      buttons.push({
        text: t('library.actions.removeFromShelf'),
        style: 'destructive',
        onPress: async () => {
          try {
            await toggleShelfStatus({
              bookId: book.id,
              authorId: book.authorId,
              actionType: shelfAction,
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('library.sort')}
          onPress={openSortMenu}
          hitSlop={8}
          style={styles.toolHit}
        >
          <FontAwesome name="sort" size={18} color={colors.accent} />
        </Pressable>
      </View>

      {loading && Object.values(shelves).every((list) => !list || list.length === 0) ? (
        <LoadingBlock />
      ) : (
        <ScrollView
          ref={scrollRef}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + spacing.xl },
          ]}
        >
          {error ? <EmptyState message={error} /> : null}

          {LIBRARY_SHELF_ORDER.map((id) => {
            const list = visibleShelves[id] ?? [];
            const total = counts[id] ?? 0;
            if (searching && list.length === 0) return null;
            const isOpen = searching || openShelves.includes(id);
            const isShoppingShelf = id === 'shopping';
            const showAllBooks = expandedAll.includes(id);
            const shown =
              showAllBooks || searching
                ? list
                : list.slice(0, GRID_PREVIEW_LIMIT);
            const hidden = list.length - shown.length;

            return (
              <View
                key={id}
                style={styles.section}
                onLayout={(event) => {
                  sectionY.current[id] = event.nativeEvent.layout.y;
                  setLayoutTick((tick) => tick + 1);
                }}
              >
                <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    onPress={() => toggleShelf(id)}
                    style={({ pressed }) => [styles.sectionTitle, { opacity: pressed ? 0.72 : 1 }]}
                  >
                    <FontAwesome
                      name={isOpen ? 'chevron-down' : 'chevron-right'}
                      size={11}
                      color={colors.accent}
                      style={styles.chevron}
                    />
                    <FontAwesome
                      name={(LIBRARY_SHELF_ICONS[id] ?? 'book') as React.ComponentProps<typeof FontAwesome>['name']}
                      size={14}
                      color={isShoppingShelf ? colors.accent : colors.textSecondary}
                    />
                    <AppText variant="sectionTitle" numberOfLines={1} style={styles.sectionName}>
                      {t(`library.shelves.${id}`)}
                    </AppText>
                    <View style={[styles.countBadge, { backgroundColor: colors.surfaceElevated }]}>
                      <AppText variant="caption" color={colors.textSecondary}>
                        {searching ? list.length : total}
                      </AppText>
                    </View>
                  </Pressable>

                  {isShoppingShelf && isOpen && total > 0 ? (
                    <View style={styles.tools}>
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
                      {!selectMode ? (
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
                    </View>
                  ) : null}
                </View>

                {isOpen ? (
                  list.length === 0 ? (
                    <AppText variant="caption" color={colors.textMuted} style={styles.emptyShelf}>
                      {t('library.empty')}
                    </AppText>
                  ) : (
                    <View>
                      <View style={styles.grid}>
                        {shown.map((item) => {
                          const selected = isShoppingShelf && selectedIds.includes(item.id);
                          return (
                            <BookCard
                              key={item.id}
                              book={item}
                              width={coverWidth}
                              hideAuthor
                              hideRating
                              compact
                              selected={selectMode && selected}
                              onPress={
                                isShoppingShelf && selectMode
                                  ? () => onBookPress(item)
                                  : undefined
                              }
                              onLongPress={() => {
                                if (isShoppingShelf && !selectMode) {
                                  setSelectMode(true);
                                  setSelectedIds([item.id]);
                                  return;
                                }
                                openQuickActions(item, id);
                              }}
                            />
                          );
                        })}
                      </View>
                      {hidden > 0 || (showAllBooks && list.length > GRID_PREVIEW_LIMIT) ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => toggleExpandedAll(id)}
                          hitSlop={8}
                          style={styles.showMore}
                        >
                          <AppText variant="caption" color={colors.accent}>
                            {showAllBooks
                              ? t('library.showLess')
                              : t('library.showAll', { count: list.length })}
                          </AppText>
                        </Pressable>
                      ) : null}
                    </View>
                  )
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      )}

      {shoppingOpen && selectMode ? (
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    marginBottom: spacing.sm,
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
  list: {
    paddingHorizontal: spacing.screen,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  section: {
    marginBottom: spacing.s12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
  },
  chevron: {
    width: 12,
  },
  sectionName: {
    flexShrink: 1,
    fontSize: 17,
  },
  countBadge: {
    minWidth: 24,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  emptyShelf: {
    paddingVertical: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: GRID_GAP,
    rowGap: spacing.sm,
  },
  showMore: {
    alignSelf: 'center',
    minHeight: 36,
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  listTitle: {
    fontSize: 14,
  },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  toolHit: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    paddingVertical: spacing.xs,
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
