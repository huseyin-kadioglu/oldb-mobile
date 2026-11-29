import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText, BookCover, ProgressBar } from '@/src/components/ui';
import type { BookDto } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';
import { spacing } from '@/src/theme';

function formatRating(value: number): string {
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

export function BookCard({
  book,
  width,
  hideAuthor,
  showProgress,
  preferUserRating,
}: {
  book: BookDto;
  width: number;
  hideAuthor?: boolean;
  showProgress?: boolean;
  preferUserRating?: boolean;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const height = Math.round(width * 1.5);
  const rating = Number(book.averageRating ?? 0);
  const rated = Number(book.ratingCount ?? 0) > 0 && rating > 0;
  const userRating = Number(book.rating ?? 0);
  const pages = Number(book.pageCount ?? 0);
  const current = Number(book.currentPage ?? 0);
  const progress = pages > 0 ? Math.round((current / pages) * 100) : 0;

  return (
    <Pressable
      style={[styles.cell, { width }]}
      onPress={() => router.push(`/book/${book.id}`)}
    >
      <BookCover uri={book.coverUrl} width={width} height={height} />
      {showProgress && pages > 0 ? <ProgressBar value={progress} compact /> : null}
      <AppText variant="caption" numberOfLines={2}>
        {book.title}
      </AppText>
      {!hideAuthor && book.authorName ? (
        <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
          {book.authorName}
        </AppText>
      ) : null}
      {preferUserRating && userRating > 0 ? (
        <AppText variant="caption" color={colors.accent}>
          {t('discover.ratingValue', { rating: formatRating(userRating) })}
        </AppText>
      ) : null}
      {!preferUserRating && rated ? (
        <AppText variant="caption" color={colors.accent}>
          {t('discover.ratingValue', { rating: formatRating(rating) })}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    gap: spacing.xs,
  },
});
