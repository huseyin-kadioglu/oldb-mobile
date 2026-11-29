import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getProfileSummary, getProfileSummaryByUsername } from '@/src/api/apiService';
import { AppText, BookCover, EmptyState, LoadingBlock } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { otherActivities } from '@/src/domain/profileLists';
import type { ProfileActivity } from '@/src/domain/types';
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

export default function ActivityScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const name = Array.isArray(username) ? username[0] : username;
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState<ProfileActivity[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!name) return;
    const summary =
      name === user?.username
        ? await getProfileSummary()
        : await getProfileSummaryByUsername(name);
    setItems(otherActivities(summary.recentActivity ?? []));
    setLoading(false);
  }, [name, user?.username]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load().catch(() => setLoading(false));
    }, [load])
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.pad}
    >
      <AppText variant="screenTitle">{t('profile.activity')}</AppText>
      {loading ? (
        <LoadingBlock />
      ) : items.length === 0 ? (
        <EmptyState message={t('library.empty')} />
      ) : (
        items.map((item, index) => (
          <Pressable
            key={`${item.bookId}-${item.status}-${index}`}
            style={styles.row}
            onPress={() => item.bookId && router.push(`/book/${item.bookId}`)}
          >
            <BookCover uri={item.coverUrl} width={40} height={60} />
            <View style={styles.meta}>
              <AppText numberOfLines={2}>
                {item.bookTitle}
                {item.status
                  ? ` · ${t(`activity.${item.status}`, { defaultValue: item.status })}`
                  : ''}
              </AppText>
              {formatDate(item.updateDate || item.readDate) ? (
                <AppText variant="caption" color={colors.textMuted}>
                  {formatDate(item.updateDate || item.readDate)}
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
    alignItems: 'center',
  },
  meta: {
    flex: 1,
    gap: spacing.xs,
  },
});
