import { useCallback, useLayoutEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getProfileSummary, getProfileSummaryByUsername } from '@/src/api/apiService';
import { AppText, BookCover, EmptyState, LoadingBlock } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { finishedActivities } from '@/src/domain/profileLists';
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

function monthLabel(iso: string): string {
  const date = new Date(`${iso}-01`);
  if (Number.isNaN(date.getTime())) return iso;
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(date);
}

export default function HistoryScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const name = Array.isArray(username) ? username[0] : username;
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const navigation = useNavigation();
  const { user } = useAuth();
  const [groups, setGroups] = useState<{ key: string; items: ProfileActivity[] }[]>([]);
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('profile.history') });
  }, [navigation, t]);

  const load = useCallback(async () => {
    if (!name) return;
    const summary =
      name === user?.username
        ? await getProfileSummary()
        : await getProfileSummaryByUsername(name);
    const finished = finishedActivities(summary.recentActivity ?? []);
    const next: { key: string; items: ProfileActivity[] }[] = [];
    for (const item of finished) {
      const key = (item.readDate || item.updateDate || '').slice(0, 7) || 'unknown';
      const group = next.find((entry) => entry.key === key);
      if (group) group.items.push(item);
      else next.push({ key, items: [item] });
    }
    setGroups(next);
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
      {loading && groups.length === 0 ? (
        <LoadingBlock />
      ) : groups.length === 0 ? (
        <EmptyState message={t('library.empty')} />
      ) : (
        groups.map((group) => (
          <View key={group.key} style={styles.group}>
            <AppText variant="label" color={colors.textSecondary}>
              {monthLabel(group.key)}
            </AppText>
            {group.items.map((item) => (
              <Pressable
                key={`${item.bookId}-${item.readDate}`}
                style={styles.row}
                onPress={() => item.bookId && router.push(`/book/${item.bookId}`)}
              >
                <BookCover uri={item.coverUrl} width={40} height={60} />
                <View style={styles.meta}>
                  <AppText numberOfLines={1}>{item.bookTitle}</AppText>
                  {item.authorName ? (
                    <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                      {item.authorName}
                    </AppText>
                  ) : null}
                  {(item.rating ?? 0) > 0 ? (
                    <AppText variant="caption" color={colors.accent}>
                      {t('discover.ratingValue', { rating: item.rating })}
                    </AppText>
                  ) : null}
                  {formatDate(item.readDate || item.updateDate) ? (
                    <AppText variant="caption" color={colors.textMuted}>
                      {formatDate(item.readDate || item.updateDate)}
                    </AppText>
                  ) : null}
                </View>
              </Pressable>
            ))}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: {
    padding: spacing.md,
    gap: spacing.lg,
    paddingBottom: spacing.xl,
  },
  group: {
    gap: spacing.s12,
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
