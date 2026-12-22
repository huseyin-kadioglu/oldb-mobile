import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getBestsellerRanking, getCommunityRanking, getMostReadRanking } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, BookCover, EmptyState, LoadingBlock } from '@/src/components/ui';
import type { RankedShelf } from '@/src/domain/types';
import { rankingMeta } from '@/src/domain/rankingCopy';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function RankingSeeAllScreen() {
  const { kind } = useLocalSearchParams<{ kind: string }>();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const [shelf, setShelf] = useState<RankedShelf | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let result: { available: boolean; shelf: RankedShelf | null };
      if (kind === 'bestsellers-weekly') {
        result = await getBestsellerRanking('WEEKLY');
      } else if (kind === 'bestsellers-monthly') {
        result = await getBestsellerRanking('MONTHLY');
      } else if (kind === 'most-read-year') {
        result = await getMostReadRanking('year');
      } else if (kind === 'most-read-week') {
        result = await getMostReadRanking('week');
      } else if (kind === 'most-read-all') {
        result = await getMostReadRanking('all');
      } else if (kind === 'most-read-month') {
        result = await getMostReadRanking('month');
      } else if (
        kind === 'currently-reading' ||
        kind === 'library' ||
        kind === 'favourites' ||
        kind === 'radar' ||
        kind === 'top-rated'
      ) {
        result = await getCommunityRanking(kind);
      } else {
        result = await getMostReadRanking('month');
      }
      setShelf(result.available ? result.shelf : null);
    } catch (err) {
      setError(extractApiErrorMessage(err) || t('ranking.loadError'));
      setShelf(null);
    } finally {
      setLoading(false);
    }
  }, [kind, t]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  if (loading) {
    return (
      <View style={[styles.padded, { backgroundColor: colors.background }]}>
        <LoadingBlock />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.padded, { backgroundColor: colors.background }]}>
        <EmptyState message={error} />
      </View>
    );
  }

  const items = shelf?.items ?? [];
  if (!shelf || items.length === 0) {
    return (
      <View style={[styles.padded, { backgroundColor: colors.background }]}>
        <EmptyState message={t('ranking.empty')} />
      </View>
    );
  }

  const meta = rankingMeta(shelf, t);

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.padded}
    >
      <AppText variant="sectionTitle">{shelf.title || t('ranking.title')}</AppText>
      {meta.line ? (
        <AppText variant="caption" color={colors.textSecondary}>
          {meta.line}
        </AppText>
      ) : null}
      {meta.note ? (
        <AppText variant="caption" color={colors.textMuted}>
          {meta.note}
        </AppText>
      ) : null}
      <View style={styles.list}>
        {items.map((book) => (
          <Pressable
            key={`${book.rank}-${book.id}`}
            style={[styles.row, { borderColor: colors.border }]}
            onPress={() => router.push(`/book/${book.id}`)}
          >
            <AppText style={[styles.rank, { color: colors.accent }]}>{book.rank}</AppText>
            <BookCover uri={book.coverUrl} width={48} height={72} />
            <View style={styles.meta}>
              <AppText numberOfLines={2}>{book.title}</AppText>
              {book.authorName ? (
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                  {book.authorName}
                </AppText>
              ) : null}
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  padded: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.s12,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rank: {
    width: 28,
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  meta: {
    flex: 1,
    gap: 2,
  },
});
