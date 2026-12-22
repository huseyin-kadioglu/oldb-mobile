import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, BookCover } from '@/src/components/ui';
import type { RankedShelf } from '@/src/domain/types';
import { rankingMeta } from '@/src/domain/rankingCopy';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

type Props = {
  shelf?: RankedShelf | null;
  titleFallback: string;
  seeAllHref?: string;
};

export function RankedBookRail({ shelf, titleFallback, seeAllHref }: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const items = (shelf?.items ?? []).filter((book) => book?.id != null);
  if (!shelf || items.length === 0) return null;

  const title = shelf.title?.trim() || titleFallback;
  const meta = rankingMeta(shelf, t);

  return (
    <View style={styles.rail}>
      <View style={styles.railHead}>
        <AppText variant="sectionTitle" style={styles.railTitle}>
          {title}
        </AppText>
        {seeAllHref ? (
          <Pressable
            onPress={() => router.push(seeAllHref as never)}
            hitSlop={8}
            style={styles.seeAll}
          >
            <AppText variant="caption" color={colors.primary}>
              {t('home.seeAll')}
            </AppText>
            <FontAwesome name="chevron-right" size={10} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>
      {meta.line ? (
        <AppText variant="caption" color={colors.textSecondary} style={styles.subtitle}>
          {meta.line}
        </AppText>
      ) : null}
      {meta.note ? (
        <AppText variant="caption" color={colors.textMuted} style={styles.subtitle}>
          {meta.note}
        </AppText>
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.railRow}
      >
        {items.map((book) => (
          <Pressable
            key={`${book.rank}-${book.id}`}
            style={styles.railItem}
            onPress={() => router.push(`/book/${book.id}`)}
          >
            <View style={styles.coverWrap}>
              <BookCover uri={book.coverUrl} width={72} height={108} />
              <AppText style={[styles.rank, { color: colors.accent }]}>{book.rank}</AppText>
            </View>
            <AppText numberOfLines={2} style={[styles.title, { color: colors.text }]}>
              {book.title}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    gap: spacing.sm,
  },
  railHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  railTitle: {
    flex: 1,
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  subtitle: {
    marginTop: -2,
  },
  railRow: {
    gap: spacing.md,
    paddingRight: spacing.screen,
  },
  railItem: {
    width: 72,
    gap: 1,
  },
  title: {
    fontSize: 11,
    lineHeight: 13,
  },
  coverWrap: {
    position: 'relative',
  },
  rank: {
    position: 'absolute',
    left: 2,
    bottom: 0,
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 32,
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
