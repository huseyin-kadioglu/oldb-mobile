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
  onPressBook: () => void;
  onUpdateProgress?: () => void;
  plain?: boolean;
  chevron?: boolean;
};

export function CurrentlyReadingCard({
  book,
  onPressBook,
  onUpdateProgress,
  plain,
  chevron,
}: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const percent = readingProgressPercent(book.currentPage, book.pageCount);

  return (
    <View
      style={[
        styles.card,
        plain ? styles.plain : null,
        plain
          ? null
          : { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={book.title}
        onPress={onPressBook}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.72 : 1 }]}
      >
        <BookCover uri={book.coverUrl} width={plain ? 40 : 52} height={plain ? 60 : 78} />
        <View style={styles.meta}>
          <AppText variant="bookTitle" numberOfLines={1}>
            {book.title}
          </AppText>
          {book.authorName ? (
            <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
              {book.authorName}
            </AppText>
          ) : null}
          <View style={styles.pageRow}>
            {book.currentPage != null && book.pageCount != null ? (
              <AppText variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.pages}>
                {t('home.pageOf', {
                  current: book.currentPage,
                  total: book.pageCount,
                })}
              </AppText>
            ) : (
              <View style={styles.pages} />
            )}
            {percent != null ? (
              <AppText variant="caption" color={colors.textSecondary}>
                {t('home.percent', { value: percent })}
              </AppText>
            ) : null}
          </View>
          {percent != null ? <ProgressBar value={percent} compact /> : null}
          {onUpdateProgress ? (
            <Pressable onPress={onUpdateProgress} hitSlop={8} style={styles.update}>
              <AppText variant="caption" color={colors.primary}>
                {t('home.updateProgress')} →
              </AppText>
            </Pressable>
          ) : null}
        </View>
        {chevron ? (
          <FontAwesome name="chevron-right" size={12} color={colors.textMuted} />
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.s12,
  },
  plain: {
    borderWidth: 0,
    padding: 0,
    backgroundColor: 'transparent',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.s12,
    alignItems: 'center',
  },
  meta: {
    flex: 1,
    gap: spacing.xs,
    justifyContent: 'center',
  },
  pageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pages: {
    flex: 1,
  },
  update: {
    minHeight: 32,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
});
