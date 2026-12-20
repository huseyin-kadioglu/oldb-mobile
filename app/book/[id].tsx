import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  createUserActivity,
  getBookById,
  getBookSocial,
  getBookStoreLinks,
  getDiscoverBooks,
  getProfileSummary,
  toggleShelfStatus,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import { BookCard } from '@/src/components/BookCard';
import { BookTabBar } from '@/src/components/BookTabBar';
import { BookComments, revealScroller } from '@/src/components/BookComments';
import { ProgressModal } from '@/src/components/ProgressModal';
import { ReadingStatusPanel } from '@/src/components/ReadingStatusPanel';
import { Toast, type ToastTone } from '@/src/components/Toast';
import { AppText, BookCover, LoadingBlock, SecondaryButton } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useDataRefresh } from '@/src/context/DataRefreshContext';
import { BookActivityStatus } from '@/src/domain/statuses';
import type { BookDto, BookStoreLink, ContinueReadingBook, UserDiscovery } from '@/src/domain/types';
import { isCurrentlyReading } from '@/src/domain/types';
import { useReduceMotion } from '@/src/hooks/useReduceMotion';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';
import { radii, spacing } from '@/src/theme';

function formatRating(value: number): string {
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function firstGenre(genres?: BookDto['genres']): string | null {
  if (!genres) return null;
  const raw = Array.isArray(genres) ? genres.join(',') : genres;
  const token = raw.split(',').map((part) => part.trim()).find((part) => part.length > 2);
  return token ?? null;
}

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const { generation, invalidate } = useDataRefresh();
  const scrollRef = useRef<{
    scrollTo: (options: { y: number; animated?: boolean }) => void;
    measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void;
  } | null>(null);
  const scrollOffset = useRef(0);
  const request = useRef(0);
  const reduceMotion = useReduceMotion();
  const [descriptionOpen, setDescriptionOpen] = useState(false);

  const [book, setBook] = useState<BookDto | null>(null);
  const [others, setOthers] = useState<BookDto[]>([]);
  const [similar, setSimilar] = useState<BookDto[]>([]);
  const [readers, setReaders] = useState<UserDiscovery[]>([]);
  const [storeLinks, setStoreLinks] = useState<BookStoreLink[]>([]);
  const [affiliateDisclosure, setAffiliateDisclosure] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [progressBook, setProgressBook] = useState<ContinueReadingBook | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);
  const [viewerRating, setViewerRating] = useState(0);
  const onViewerRating = useCallback((rating: number) => {
    if (rating > 0) setViewerRating(rating);
  }, []);

  useEffect(() => {
    setBook(null);
    setOthers([]);
    setSimilar([]);
    setReaders([]);
    setStoreLinks([]);
    setAffiliateDisclosure(false);
    setViewerRating(0);
    setDescriptionOpen(false);
    setError(null);
    setLoading(true);
  }, [id]);

  const load = useCallback(async () => {
    if (!id) return;
    const ticket = ++request.current;
    setError(null);
    try {
      const next = await getBookById(id);
      if (ticket !== request.current) return;
      setBook(next);
      if (isAuthenticated) {
        const summary = await getProfileSummary().catch(() => null);
        const known = Number(
          summary?.reviews?.find((item) => item.bookId === next.id)?.rating ??
            summary?.recentActivity?.find((item) => item.bookId === next.id)?.rating ??
            0
        );
        if (ticket === request.current && known > 0) setViewerRating(known);
      }
      const social = await getBookSocial(id).catch(() => null);
      if (ticket !== request.current) return;
      const authorBooks = (social?.authorOtherBooks ?? []).filter(
        (item) => item.id !== next.id
      );
      setOthers(authorBooks);
      setReaders(social?.readers ?? []);
      const stores = await getBookStoreLinks(next.id).catch(() => null);
      if (ticket !== request.current) return;
      setStoreLinks((stores?.links ?? []).filter((link) => !!link.productUrl));
      setAffiliateDisclosure(!!stores?.affiliateDisclosure);
      const genre = firstGenre(next.genres);
      if (genre) {
        const page = await getDiscoverBooks({
          genre,
          sort: 'mostRead',
          size: 12,
        }).catch(() => null);
        if (ticket !== request.current) return;
        setSimilar(
          (page?.content ?? [])
            .filter(
              (item) =>
                item.id !== next.id &&
                (next.authorId == null || item.authorId !== next.authorId)
            )
            .slice(0, 8)
        );
      } else {
        setSimilar([]);
      }
    } catch (e) {
      if (ticket !== request.current) return;
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      if (ticket !== request.current) return;
      setLoading(false);
    }
  }, [id, isAuthenticated, t]);

  useFocusEffect(
    useCallback(() => {
      Keyboard.dismiss();
      setLoading(true);
      load();
    }, [load, generation])
  );

  const bumpRelated = useCallback(() => {
    invalidate(['home', 'library', 'profile', 'book', 'author']);
  }, [invalidate]);

  const act = async (payload: {
    status: string;
    currentPage?: number;
    rating?: number;
    currentlyReading?: boolean;
  }) => {
    if (!book || !isAuthenticated) return;
    setError(null);
    try {
      await createUserActivity({
        bookId: book.id,
        authorId: book.authorId,
        ...payload,
      });
      await load();
      bumpRelated();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
      throw e;
    }
  };

  const toggle = async (actionType: string) => {
    if (!book || !isAuthenticated) return;
    setError(null);
    setStatusError(null);
    try {
      await toggleShelfStatus({
        bookId: book.id,
        authorId: book.authorId,
        actionType,
      });
      await load();
      bumpRelated();
    } catch (e) {
      const msg = extractApiErrorMessage(e, t('book.statusError'));
      setError(msg);
      setStatusError(msg);
      throw e;
    }
  };

  const clearExclusiveReading = async () => {
    if (!book || !isAuthenticated) return;
    setStatusBusy(true);
    setStatusError(null);
    try {
      if (book.dropped) {
        await toggleShelfStatus({
          bookId: book.id,
          authorId: book.authorId,
          actionType: BookActivityStatus.DROPPED,
        });
      } else if (book.read || book.isRead) {
        await toggleShelfStatus({
          bookId: book.id,
          authorId: book.authorId,
          actionType: BookActivityStatus.READ,
        });
      } else if (book.inReadList) {
        await toggleShelfStatus({
          bookId: book.id,
          authorId: book.authorId,
          actionType: BookActivityStatus.READLIST,
        });
      }
      await load();
      bumpRelated();
      setToast({ message: t('book.statusSaved'), tone: 'success' });
    } catch (e) {
      setStatusError(extractApiErrorMessage(e, t('book.statusError')));
      throw e;
    } finally {
      setStatusBusy(false);
    }
  };

  const selectExclusive = async (kind: 'want' | 'reading' | 'read' | 'dropped') => {
    if (!book || !isAuthenticated) return;
    setStatusBusy(true);
    setStatusError(null);
    try {
      if (kind === 'want') {
        await act({
          status: BookActivityStatus.READLIST,
          currentPage: 0,
          currentlyReading: false,
        });
      } else if (kind === 'reading') {
        await act({
          status: BookActivityStatus.READLIST,
          currentlyReading: true,
        });
      } else if (kind === 'read') {
        await act({ status: BookActivityStatus.READ });
      } else {
        await act({ status: BookActivityStatus.DROPPED });
      }
      setToast({ message: t('book.statusSaved'), tone: 'success' });
    } catch (e) {
      setStatusError(extractApiErrorMessage(e, t('book.statusError')));
      throw e;
    } finally {
      setStatusBusy(false);
    }
  };

  if (loading && !book) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingBlock />
      </View>
    );
  }

  if (!book) {
    return (
      <View style={[styles.padded, { backgroundColor: colors.background }]}>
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

  const year = book.publishYear ?? book.publicationYear;
  const rating = Number(book.averageRating ?? 0);
  const ratingCount = Number(book.ratingCount ?? 0);
  const genreList = (Array.isArray(book.genres) ? book.genres.join(',') : book.genres || '')
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 1);
  const reading =
    !!book.inReadList &&
    isCurrentlyReading({
      currentPage: book.currentPage,
      readingStartedAt: book.readingStartedAt,
    });
  const want = !!book.inReadList && !reading;
  const exclusiveKind = book.dropped
    ? 'dropped'
    : book.read || book.isRead
      ? 'read'
      : reading
        ? 'reading'
        : want
          ? 'want'
          : null;
  const userRating = Number(book.rating ?? 0);
  const description = book.description?.trim() ?? '';
  const descriptionLong = description.length > 180;
  const shownDescription =
    descriptionOpen || !descriptionLong ? description : `${description.slice(0, 180).trim()}…`;

  const showComposer = (pageY: number) => {
    revealScroller(scrollRef.current, pageY, scrollOffset.current, !reduceMotion);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
    <ScrollView
      ref={(node) => {
        scrollRef.current = node as typeof scrollRef.current;
      }}
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.padded, { paddingBottom: spacing.xl }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      automaticallyAdjustKeyboardInsets
      removeClippedSubviews={false}
      scrollEventThrottle={16}
      onScroll={(event) => {
        scrollOffset.current = event.nativeEvent.contentOffset.y;
      }}
    >
      <View style={styles.hero}>
        <BookCover uri={book.coverUrl} width={104} height={156} />
        <View style={styles.heroMeta}>
          <AppText variant="bookTitle">{book.title}</AppText>
          {book.authorName ? (
            <Pressable
              onPress={() =>
                book.authorId &&
                router.push({
                  pathname: '/author/[id]',
                  params: { id: String(book.authorId) },
                })
              }
              style={styles.authorHit}
              hitSlop={6}
            >
              <AppText color={colors.accent} style={styles.linkText}>
                {book.authorName}
              </AppText>
            </Pressable>
          ) : null}
          {year || book.pageCount ? (
            <View style={styles.metaLine}>
              {year ? (
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/year/[year]', params: { year: String(year) } })
                  }
                  hitSlop={8}
                >
                  <AppText variant="caption" color={colors.accent} style={styles.linkText}>
                    {t('book.published', { year })}
                  </AppText>
                </Pressable>
              ) : null}
              {year && book.pageCount ? (
                <AppText variant="caption" color={colors.textMuted}>
                  ·
                </AppText>
              ) : null}
              {book.pageCount ? (
                <AppText variant="caption" color={colors.textSecondary}>
                  {t('book.pages', { count: book.pageCount })}
                </AppText>
              ) : null}
            </View>
          ) : null}
          {ratingCount > 0 && rating > 0 ? (
            <AppText variant="caption" color={colors.accent}>
              {t('discover.ratingValue', { rating: formatRating(rating) })}
              {' · '}
              {t('book.ratingCount', { count: ratingCount })}
            </AppText>
          ) : null}
          {genreList.length > 0 ? (
            <View style={styles.genreRow}>
              {genreList.map((genre) => (
                <Pressable
                  key={genre}
                  hitSlop={6}
                  onPress={() =>
                    router.push({
                      pathname: '/discover/catalog',
                      params: { genre },
                    })
                  }
                >
                  <AppText variant="caption" color={colors.accent} style={styles.linkText}>
                    {genre}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      </View>

      {error ? <AppText color={colors.danger}>{error}</AppText> : null}

      {isAuthenticated ? (
        <ReadingStatusPanel
          exclusive={exclusiveKind}
          inLibrary={!!book.inLibrary}
          inShopping={!!book.inShopping}
          liked={!!book.liked}
          busy={statusBusy}
          error={statusError}
          currentPage={book.currentPage}
          pageCount={book.pageCount}
          onSelectExclusive={(kind) => selectExclusive(kind)}
          onClearExclusive={() => clearExclusiveReading()}
          onToggleLibrary={() => toggle(BookActivityStatus.LIBRARY)}
          onToggleShopping={() => toggle(BookActivityStatus.SHOPPING)}
          onToggleLike={() => toggle(BookActivityStatus.LIKE)}
          onUpdateProgress={() =>
            setProgressBook({
              id: book.id,
              bookId: book.id,
              title: book.title,
              authorName: book.authorName,
              coverUrl: book.coverUrl,
              authorId: book.authorId,
              currentPage: book.currentPage,
              pageCount: book.pageCount,
              readingStartedAt: book.readingStartedAt,
            })
          }
        />
      ) : null}

      {isAuthenticated ? (
        <View style={[styles.ratingRow, { borderColor: colors.border }]}>
          <AppText color={colors.textSecondary} numberOfLines={1} style={styles.ratingLabel}>
            {t('book.yourRating')}
          </AppText>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Pressable
                key={value}
                style={styles.starHit}
                onPress={() => {
                  setViewerRating(value);
                  void act({ status: BookActivityStatus.READ, rating: value }).catch(() => undefined);
                }}
              >
                <AppText
                  style={styles.star}
                  color={value <= (viewerRating || userRating) ? colors.accent : colors.textMuted}
                >
                  ★
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={[styles.about, { borderColor: colors.border }]}>
        <AppText variant="sectionTitle">{t('book.about')}</AppText>
        <AppText color={colors.textSecondary}>
          {shownDescription || t('book.noDescription')}
        </AppText>
        {descriptionLong ? (
          <Pressable onPress={() => setDescriptionOpen((open) => !open)} hitSlop={8} style={styles.authorHit}>
            <AppText color={colors.primary}>
              {descriptionOpen ? t('book.readLess') : t('book.readMore')}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {storeLinks.length > 0 ? (
        <View style={[styles.storeBlock, { borderColor: colors.border }]}>
          <AppText variant="caption" color={colors.textSecondary} style={styles.storeTitle}>
            {t('store.whereToBuy')}
          </AppText>
          {storeLinks.map((link) => (
            <Pressable
              key={`${link.storeCode}-${link.id ?? link.productUrl}`}
              style={styles.storeRow}
              onPress={() => Linking.openURL(link.productUrl)}
              accessibilityRole="link"
              accessibilityLabel={
                link.priceAmount != null
                  ? `${link.storeName || link.storeCode}, ${t('store.price', {
                      value: new Intl.NumberFormat(i18n.language?.startsWith('en') ? 'en' : 'tr', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }).format(Number(link.priceAmount)),
                    })}`
                  : `${link.storeName || link.storeCode}, ${t('store.openStore')}`
              }
            >
              <View
                style={[
                  styles.storeIcon,
                  {
                    backgroundColor:
                      link.storeCode === 'AMAZON_TR' ? '#FF9900' : '#F5C518',
                  },
                ]}
              >
                <FontAwesome
                  name={link.storeCode === 'AMAZON_TR' ? 'shopping-cart' : 'book'}
                  size={14}
                  color="#111"
                />
              </View>
              <View style={styles.storeMeta}>
                <AppText style={styles.storeName} numberOfLines={1}>
                  {link.storeName || link.storeCode}
                </AppText>
                {link.secondaryText ? (
                  <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
                    {link.secondaryText}
                  </AppText>
                ) : null}
              </View>
              {link.priceAmount != null ? (
                <AppText style={styles.storePrice}>
                  {t('store.price', {
                    value: new Intl.NumberFormat(i18n.language?.startsWith('en') ? 'en' : 'tr', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }).format(Number(link.priceAmount)),
                  })}
                </AppText>
              ) : null}
              <FontAwesome name="external-link" size={12} color={colors.textMuted} />
            </Pressable>
          ))}
          {affiliateDisclosure ? (
            <AppText variant="caption" color={colors.textMuted}>
              {t('store.affiliateDisclosure')}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {readers.length > 0 ? (
        <View style={styles.readersBlock}>
          <View style={styles.readersHead}>
            <AppText style={styles.readersTitle}>{t('discovery.bookReaders')}</AppText>
            <Pressable
              onPress={() =>
                router.push({ pathname: '/book-readers/[id]', params: { id: String(book.id) } })
              }
              hitSlop={8}
              style={styles.seeAll}
            >
              <AppText variant="caption" color={colors.textSecondary}>
                {t('discovery.seeAll')}
              </AppText>
              <FontAwesome name="chevron-right" size={10} color={colors.textMuted} />
            </Pressable>
          </View>
          <View style={styles.readersRow}>
            {readers.slice(0, 6).map((reader) => {
              const label = reader.profileName || reader.username || '?';
              const avatar = resolveMediaUrl(reader.avatarUrl);
              return (
                <Pressable
                  key={String(reader.userId ?? reader.username)}
                  onPress={() =>
                    reader.username &&
                    router.push({
                      pathname: '/user/[username]',
                      params: { username: reader.username },
                    })
                  }
                  style={styles.readerItem}
                >
                  <View
                    style={[
                      styles.readerAvatar,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    {avatar ? (
                      <Image
                        source={{ uri: avatar }}
                        style={styles.readerAvatarImage}
                        contentFit="cover"
                      />
                    ) : (
                      <AppText style={styles.readerInitial}>
                        {label.trim().charAt(0).toUpperCase()}
                      </AppText>
                    )}
                  </View>
                  <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                    {reader.username || label}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <BookComments
        targetId={book.id}
        viewerUsername={user?.username}
        enabled={isAuthenticated}
        onViewerRating={onViewerRating}
        onComposerFocus={showComposer}
      />

      <Rail title={t('book.otherBooks')} books={others} />
      <Rail title={t('book.similar')} books={similar} />

      <ProgressModal
        visible={!!progressBook}
        book={progressBook}
        completed={!!book.read}
        onClose={() => setProgressBook(null)}
        onSaved={async () => {
          await load();
          bumpRelated();
        }}
      />
      {toast ? (
        <Toast
          message={toast.message}
          tone={toast.tone}
          onDismiss={() => setToast(null)}
        />
      ) : null}
    </ScrollView>
    </KeyboardAvoidingView>
    <BookTabBar />
    </View>
  );
}

function Rail({ title, books }: { title: string; books: BookDto[] }) {
  if (books.length === 0) return null;
  return (
    <View style={styles.block}>
      <AppText variant="sectionTitle">{title}</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {books.map((item) => (
          <BookCard key={item.id} book={item} width={84} hideRating />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  padded: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.s12,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.s12,
  },
  heroMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  metaLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  authorHit: {
    minHeight: 32,
    justifyContent: 'center',
  },
  linkText: {
    textDecorationLine: 'underline',
  },
  genreRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
  primaryAction: {
    minHeight: 44,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  secondaryAction: {
    minHeight: 44,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  ratingLabel: {
    flexShrink: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.xs,
  },
  about: {
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
  },
  storeBlock: {
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
  },
  storeTitle: {
    fontWeight: '600',
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  storeIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeMeta: {
    flex: 1,
    gap: 2,
  },
  storeName: {
    fontWeight: '600',
  },
  storePrice: {
    fontWeight: '600',
  },
  stars: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  starHit: {
    width: 36,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: {
    fontSize: 28,
    lineHeight: 32,
  },
  block: {
    gap: spacing.sm,
  },
  rail: {
    gap: spacing.sm,
  },
  readersBlock: {
    gap: spacing.sm,
  },
  readersHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  readersTitle: {
    fontFamily: 'Georgia',
    fontSize: 17,
    fontWeight: '600',
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 28,
  },
  readersRow: {
    flexDirection: 'row',
    gap: spacing.s12,
  },
  readerItem: {
    width: 56,
    alignItems: 'center',
    gap: 4,
  },
  readerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  readerAvatarImage: {
    width: 44,
    height: 44,
  },
  readerInitial: {
    fontFamily: 'Georgia',
    fontSize: 15,
    fontWeight: '600',
  },
});
