import { useCallback, useLayoutEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getProfileSummary, getProfileSummaryByUsername } from '@/src/api/apiService';
import { ActivitySentence } from '@/src/components/ActivitySentence';
import { EmptyState, LoadingBlock } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { activityFeed } from '@/src/domain/profileLists';
import type { ProfileActivity } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function ActivityScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const name = Array.isArray(username) ? username[0] : username;
  const { t } = useTranslation();
  const colors = useThemeColors();
  const navigation = useNavigation();
  const { user } = useAuth();
  const [items, setItems] = useState<ProfileActivity[]>([]);
  const [actorName, setActorName] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('profile.activity') });
  }, [navigation, t]);

  const load = useCallback(async () => {
    if (!name) return;
    const summary =
      name === user?.username
        ? await getProfileSummary()
        : await getProfileSummaryByUsername(name);
    setActorName(summary.profileName || summary.username || name);
    setItems(activityFeed(summary.recentActivity ?? []));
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
        <EmptyState message={t('library.empty')} />
      ) : (
        items.map((item, index) => (
          <ActivitySentence
            key={`${item.bookId}-${item.status}-${index}`}
            item={item}
            actorName={actorName}
          />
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
});
