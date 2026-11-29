import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  createUserActivity,
  getBookById,
  getBookSocial,
  getDiscoverBooks,
  getProfileSummary,
  toggleShelfStatus,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { BookCard } from '@/src/components/BookCard';
import { BookComments } from '@/src/components/BookComments';
import { ProgressModal } from '@/src/components/ProgressModal';
import { AppText, BookCover, LoadingBlock } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { BookActivityStatus } from '@/src/domain/statuses';
import type { BookDto, ContinueReadingBook } from '@/src/domain/types';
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

  const [book, setBook] = useState<BookDto | null>(null);
  const [others, setOthers] = useState<BookDto[]>([]);
  const [similar, setSimilar] = useState<BookDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progressBook, setProgressBook] = useState<ContinueReadingBook | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [viewerRating, setViewerRating] = useState(0);
  const onViewerRating = useCallback((rating: number) => {
    if (rating > 0) setViewerRating(rating);
  }, []);

  useEffect(() => {
    setViewerRating(0);
  }, [id]);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      const next = await getBookById(id);
      setBook(next);
      if (isAuthenticated) {
        const summary = await getProfileSummary().catch(() => null);
        const known = Number(
          summary?.reviews?.find((item) => item.bookId === next.id)?.rating ??
            summary?.recentActivity?.find((item) => item.bookId === next.id)?.rating ??
            0
        );
        if (known > 0) setViewerRating(known);
      }
      const social = await getBookSocial(id).catch(() => null);
      const authorBooks = (social?.authorOtherBooks ?? []).filter(
        (item) => item.id !== next.id
      );
      setOthers(authorBooks);
      const genre = firstGenre(next.genres);
      if (genre) {
        const page = await getDiscoverBooks({
          genre,
          sort: 'mostRead',
          size: 12,
        }).catch(() => null);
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
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
    }
  }, [id, isAuthenticated, t]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  const act = async (payload: {
    status: string;
    currentPage?: number;
    rating?: number;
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
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    }
  };

  const toggle = async (actionType: string) => {
    if (!book || !isAuthenticated) return;
    setError(null);
    try {
      await toggleShelfStatus({
        bookId: book.id,
        authorId: book.authorId,
        actionType,
      });
      await load();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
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
      </View>
    );
  }

  const year = book.publishYear ?? book.publicationYear;
  const rating = Number(book.averageRating ?? 0);
  const ratingCount = Number(book.ratingCount ?? 0);
  const genres = Array.isArray(book.genres) ? book.genres.join(', ') : book.genres;
  const reading = !!book.inReadList && (book.currentPage ?? 0) > 0;
  const want = !!book.inReadList && (book.currentPage ?? 0) <= 0;
  const userRating = Number(book.rating ?? 0);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.padded}
    >
      <View style={styles.hero}>
        <BookCover uri={book.coverUrl} width={120} height={180} />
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
            >
              <AppText color={colors.primary}>{book.authorName}</AppText>
            </Pressable>
          ) : null}
          {ratingCount > 0 && rating > 0 ? (
            <AppText variant="caption" color={colors.accent}>
              {t('book.communityRating')}
              {' · '}
              {t('discover.ratingValue', { rating: formatRating(rating) })}
              {' · '}
              {t('book.ratingCount', { count: ratingCount })}
            </AppText>
          ) : null}
          {book.pageCount ? (
            <AppText variant="caption" color={colors.textSecondary}>
              {t('book.pages', { count: book.pageCount })}
            </AppText>
          ) : null}
          {year ? (
            <AppText variant="caption" color={colors.textSecondary}>
              {t('book.published', { year })}
            </AppText>
          ) : null}
          {book.publisher ? (
            <AppText variant="caption" color={colors.textMuted}>
              {t('book.publisher', { name: book.publisher })}
            </AppText>
          ) : null}
        </View>
      </View>

      {genres ? (
        <AppText variant="caption" color={colors.textSecondary}>
          {genres}
        </AppText>
      ) : null}
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}

      {isAuthenticated ? (
        <View style={styles.actions}>
          <Chip
            label={t('book.status')}
            selected={reading || want || !!book.read}
            onPress={() => setStatusOpen(true)}
          />
          <Chip
            label={book.inLibrary ? t('book.inLibrary') : t('book.addLibrary')}
            selected={!!book.inLibrary}
            onPress={() => toggle(BookActivityStatus.LIBRARY)}
          />
          <Chip
            label={book.favourite ? t('book.unfavorite') : t('book.favorite')}
            selected={!!book.favourite}
            onPress={() => toggle(BookActivityStatus.FAVOURITE)}
          />
        </View>
      ) : null}

      {isAuthenticated ? (
        <View style={styles.block}>
          <AppText variant="caption" color={colors.textSecondary}>
            {t('book.yourRating')}
          </AppText>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Pressable
                key={value}
                style={styles.starHit}
                onPress={() => {
                  setViewerRating(value);
                  act({ status: BookActivityStatus.READ, rating: value });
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

      <AppText variant="sectionTitle">{t('book.synopsis')}</AppText>
      <AppText color={colors.textSecondary}>
        {book.description?.trim() || t('book.noDescription')}
      </AppText>

      <Rail title={t('book.otherBooks')} books={others} />
      <Rail title={t('book.similar')} books={similar} />

      <BookComments
        bookId={book.id}
        viewerUsername={user?.username}
        enabled={isAuthenticated}
        onViewerRating={onViewerRating}
      />

      <ProgressModal
        visible={!!progressBook}
        book={progressBook}
        onClose={() => setProgressBook(null)}
        onSaved={load}
      />
      <Modal
        visible={statusOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setStatusOpen(false)}
      >
        <Pressable
          style={[styles.statusBackdrop, { backgroundColor: colors.overlay }]}
          onPress={() => setStatusOpen(false)}
        >
          <Pressable
            style={[
              styles.statusSheet,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
            onPress={() => undefined}
          >
            <AppText variant="sectionTitle">{t('book.status')}</AppText>
            <Chip
              label={t('book.startReading')}
              selected={reading}
              onPress={() => {
                setStatusOpen(false);
                act({ status: BookActivityStatus.READLIST, currentPage: 1 });
              }}
            />
            <Chip
              label={t('book.markWant')}
              selected={want}
              onPress={() => {
                setStatusOpen(false);
                act({ status: BookActivityStatus.READLIST, currentPage: 0 });
              }}
            />
            <Chip
              label={t('book.markRead')}
              selected={!!book.read}
              onPress={() => {
                setStatusOpen(false);
                act({ status: BookActivityStatus.READ });
              }}
            />
            <Chip
              label={t('book.updateProgress')}
              selected={false}
              onPress={() => {
                setStatusOpen(false);
                setProgressBook({
                  id: book.id,
                  bookId: book.id,
                  title: book.title,
                  authorName: book.authorName,
                  coverUrl: book.coverUrl,
                  authorId: book.authorId,
                  currentPage: book.currentPage,
                  pageCount: book.pageCount,
                });
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        { borderColor: selected ? colors.accent : colors.border },
      ]}
    >
      <AppText variant="caption" color={selected ? colors.primary : colors.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Rail({ title, books }: { title: string; books: BookDto[] }) {
  if (books.length === 0) return null;
  return (
    <View style={styles.block}>
      <AppText variant="sectionTitle">{title}</AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {books.map((item) => (
          <BookCard key={item.id} book={item} width={84} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  padded: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  hero: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  heroMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  stars: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  starHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: {
    fontSize: 28,
    lineHeight: 32,
  },
  statusBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  statusSheet: {
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.sm,
  },
  block: {
    gap: spacing.sm,
  },
  rail: {
    gap: spacing.sm,
  },
});
