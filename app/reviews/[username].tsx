import { useCallback, useLayoutEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getProfileSummary, getProfileSummaryByUsername } from '@/src/api/apiService';
import { AppText, BookCover, EmptyState, LoadingBlock } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { reviewsByDate } from '@/src/domain/profileLists';
import type { ProfileReview } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';
import { spacing } from '@/src/theme';

function formatDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

export default function ReviewsScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const name = Array.isArray(username) ? username[0] : username;
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const navigation = useNavigation();
  const { user } = useAuth();
  const [items, setItems] = useState<ProfileReview[]>([]);
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('profile.reviews') });
  }, [navigation, t]);

  const load = useCallback(async () => {
    if (!name) return;
    const summary =
      name === user?.username
        ? await getProfileSummary()
        : await getProfileSummaryByUsername(name);
    setItems(reviewsByDate(summary.reviews ?? []));
    setLoading(false);
  }, [name, user?.username]);

  useFocusEffect(
    useCallback(() => {
      load().catch(() => setLoading(false));
    }, [load])
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.pad}
    >
      {loading && items.length === 0 ? (
        <LoadingBlock />
      ) : items.length === 0 ? (
        <EmptyState message={t('profile.reviewsEmpty')} />
      ) : (
        items.map((review) => (
          <Pressable
            key={`${review.bookId}-${review.readDate}`}
            style={styles.row}
            onPress={() => review.bookId && router.push(`/book/${review.bookId}`)}
          >
            <BookCover uri={review.coverUrl} width={40} height={60} />
            <View style={styles.meta}>
              <AppText numberOfLines={1}>{review.title}</AppText>
              {(review.rating ?? 0) > 0 ? (
                <AppText variant="caption" color={colors.accent}>
                  {t('discover.ratingValue', { rating: review.rating })}
                </AppText>
              ) : null}
              {review.comment ? (
                <AppText color={colors.textSecondary}>{review.comment}</AppText>
              ) : null}
              {formatDate(review.readDate) ? (
                <AppText variant="caption" color={colors.textMuted}>
                  {formatDate(review.readDate)}
                </AppText>
              ) : null}
            </View>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.s12,
  },
  meta: {
    flex: 1,
    gap: spacing.xs,
  },
});
