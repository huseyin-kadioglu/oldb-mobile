import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useTranslation } from 'react-i18next';

import { AppText, BookCover, ProgressBar } from '@/src/components/ui';
import type { ContinueReadingBook } from '@/src/domain/types';
import { readingProgressPercent } from '@/src/domain/statuses';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

type Props = {
  book: ContinueReadingBook;
  onPress: () => void;
  chevron?: boolean;
};

export function CurrentlyReadingCard({ book, onPress, chevron }: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const percent = readingProgressPercent(book.currentPage, book.pageCount);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={book.title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      <BookCover uri={book.coverUrl} width={36} height={54} />
      <View style={styles.meta}>
        <AppText numberOfLines={1} style={styles.title}>
          {book.title}
        </AppText>
        {book.authorName ? (
          <AppText numberOfLines={1} style={{ ...styles.author, color: colors.textSecondary }}>
            {book.authorName}
          </AppText>
        ) : null}
        <View style={styles.pageRow}>
          {book.currentPage != null && book.pageCount != null ? (
            <AppText
              numberOfLines={1}
              style={{ ...styles.pages, color: colors.textSecondary, flex: 1 }}
            >
              {t('home.pageOf', {
                current: book.currentPage,
                total: book.pageCount,
              })}
            </AppText>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {percent != null ? (
            <AppText style={{ ...styles.pages, color: colors.textSecondary }}>
              {t('home.percent', { value: percent })}
            </AppText>
          ) : null}
        </View>
        {percent != null ? <ProgressBar value={percent} compact /> : null}
      </View>
      {chevron ? (
        <FontAwesome name="chevron-right" size={11} color={colors.textMuted} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.s12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
  },
  meta: {
    flex: 1,
    gap: 2,
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Georgia',
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '600',
  },
  author: {
    fontSize: 12,
    lineHeight: 15,
  },
  pageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 1,
  },
  pages: {
    fontSize: 11,
    lineHeight: 14,
  },
});
