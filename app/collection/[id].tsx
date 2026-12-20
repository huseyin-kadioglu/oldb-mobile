import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getDiscoverCollection } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { BookCard } from '@/src/components/BookCard';
import { AppText, EmptyState, LoadingBlock } from '@/src/components/ui';
import type { EditorialShelf } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { coverWidthFor } from '@/src/storage/gridColumns';
import { spacing } from '@/src/theme';

export default function CollectionDetailScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Number(Array.isArray(params.id) ? params.id[0] : params.id);
  const { width } = useWindowDimensions();
  const coverWidth = coverWidthFor(width, 3, spacing.screen, spacing.sm);
  const [shelf, setShelf] = useState<EditorialShelf | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) {
      setError(t('discover.collectionMissing'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setShelf(await getDiscoverCollection(id));
    } catch (e) {
      setShelf(null);
      setError(extractApiErrorMessage(e, t('discover.collectionMissing')));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const books = (shelf?.books ?? []).filter((book) => book?.id != null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: shelf?.title || t('discover.collections') }} />
      {loading ? (
        <LoadingBlock />
      ) : error || !shelf ? (
        <View style={styles.padded}>
          <EmptyState message={error || t('discover.collectionMissing')} />
        </View>
      ) : (
        <FlatList
          data={books}
          keyExtractor={(item) => String(item.id)}
          numColumns={3}
          contentContainerStyle={styles.list}
          columnWrapperStyle={books.length > 0 ? styles.row : undefined}
          ListHeaderComponent={
            shelf.description ? (
              <AppText color={colors.textSecondary} style={styles.description}>
                {shelf.description}
              </AppText>
            ) : undefined
          }
          ListEmptyComponent={<EmptyState message={t('discover.empty')} />}
          renderItem={({ item }) => (
            <BookCard
              book={{
                id: item.id,
                title: item.title,
                coverUrl: item.coverUrl,
                authorName: item.authorName ?? undefined,
                authorId: item.authorId ?? undefined,
              }}
              width={coverWidth}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  padded: {
    padding: spacing.screen,
  },
  list: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  row: {
    justifyContent: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  description: {
    marginBottom: spacing.md,
  },
});
