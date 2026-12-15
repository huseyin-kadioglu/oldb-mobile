import { Pressable, StyleSheet, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter } from 'expo-router';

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
  hideRating,
  showProgress,
  preferUserRating,
  onLongPress,
}: {
  book: BookDto;
  width: number;
  hideAuthor?: boolean;
  hideRating?: boolean;
  showProgress?: boolean;
  preferUserRating?: boolean;
  onLongPress?: () => void;
}) {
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
      accessibilityRole="button"
      accessibilityLabel={book.title}
      onPress={() => router.push(`/book/${book.id}`)}
      onLongPress={onLongPress}
      delayLongPress={280}
      style={({ pressed }) => [styles.cell, { width, opacity: pressed ? 0.72 : 1 }]}
    >
      <BookCover uri={book.coverUrl} width={width} height={height} />
      {showProgress && pages > 0 ? <ProgressBar value={progress} compact /> : null}
      <AppText numberOfLines={2} style={{ ...styles.title, color: colors.text }}>
        {book.title}
      </AppText>
      {!hideAuthor && book.authorName ? (
        <AppText numberOfLines={1} style={{ ...styles.author, color: colors.textSecondary }}>
          {book.authorName}
        </AppText>
      ) : null}
      {!hideRating && preferUserRating && userRating > 0 ? (
        <View style={styles.rating}>
          <FontAwesome name="star" size={8} color={colors.accent} />
          <AppText style={{ ...styles.ratingText, color: colors.accent }}>
            {formatRating(userRating)}
          </AppText>
        </View>
      ) : null}
      {!hideRating && !preferUserRating && rated ? (
        <View style={styles.rating}>
          <FontAwesome name="star" size={8} color={colors.accent} />
          <AppText style={{ ...styles.ratingText, color: colors.accent }}>
            {formatRating(rating)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: {
    gap: 1,
  },
  title: {
    fontSize: 11,
    lineHeight: 13,
  },
  author: {
    fontSize: 10,
    lineHeight: 12,
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingText: {
    fontSize: 10,
    lineHeight: 12,
  },
});
