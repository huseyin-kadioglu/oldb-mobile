import { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getAuthorById, rateAuthor } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import { BookCard } from '@/src/components/BookCard';
import { AppText, LoadingBlock, ProgressBar } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import type { AuthorDetail } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';
import { radii, spacing } from '@/src/theme';

function CollectionBar({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const percent = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <View style={styles.block}>
      <View style={styles.barLabel}>
        <AppText variant="caption" color={colors.textSecondary}>
          {label}
        </AppText>
        <AppText variant="caption">
          {t('author.collection', { count, total, percent })}
        </AppText>
      </View>
      <ProgressBar value={percent} color={color} />
    </View>
  );
}

function formatRating(value: number): string {
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

export default function AuthorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const colors = useThemeColors();
  const { isAuthenticated } = useAuth();
  const { width } = useWindowDimensions();
  const coverWidth = Math.floor((width - spacing.md * 2 - spacing.sm * 3) / 4);

  const [author, setAuthor] = useState<AuthorDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setError(null);
    try {
      setAuthor(await getAuthorById(id));
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  if (loading && !author) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingBlock />
      </View>
    );
  }

  if (!author) {
    return (
      <View style={[styles.pad, { backgroundColor: colors.background }]}>
        <AppText color={colors.danger}>{error ?? t('common.error')}</AppText>
      </View>
    );
  }

  const portrait = resolveMediaUrl(author.portrait);
  const rating = Number(author.averageRating ?? 0);
  const rated = Number(author.ratingCount ?? 0) > 0 && rating > 0;
  const years =
    author.birthYear || author.deathYear
      ? t('author.years', {
          birth: author.birthYear ?? '',
          death: author.deathYear ?? '',
        })
      : null;

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.pad}
      numColumns={4}
      key="author-grid-4"
      columnWrapperStyle={(author.books?.length ?? 0) > 0 ? styles.row : undefined}
      data={author.books ?? []}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={[styles.card, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <View style={styles.identity}>
            <View style={[styles.portrait, { borderColor: colors.accent, backgroundColor: colors.surface }]}>
              {portrait ? (
                <Image source={{ uri: portrait }} style={styles.portraitImage} contentFit="cover" />
              ) : (
                <AppText variant="sectionTitle">{author.name?.slice(0, 1)}</AppText>
              )}
            </View>
            <View style={styles.meta}>
              <AppText variant="bookTitle">{author.name}</AppText>
              {author.country ? (
                <AppText variant="caption" color={colors.textSecondary}>
                  {author.country}
                </AppText>
              ) : null}
              {years ? (
                <AppText variant="caption" color={colors.textMuted}>
                  {years}
                </AppText>
              ) : null}
              {rated ? (
                <AppText variant="caption" color={colors.accent}>
                  {t('discover.ratingValue', { rating: formatRating(rating) })}
                </AppText>
              ) : null}
            </View>
          </View>
          <AppText color={colors.textSecondary}>
            {author.description?.trim() || t('author.bioEmpty')}
          </AppText>
          </View>
          <View style={[styles.card, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <CollectionBar
            label={t('author.readBar')}
            count={author.userReadCount ?? 0}
            total={author.totalBookCount ?? author.books?.length ?? 0}
            color={colors.progress}
          />
          <CollectionBar
            label={t('author.libraryBar')}
            count={author.userLibraryCount ?? 0}
            total={author.totalBookCount ?? author.books?.length ?? 0}
            color={colors.accent}
          />
          {isAuthenticated ? (
            <View style={styles.block}>
              <AppText variant="caption" color={colors.textSecondary}>
                {t('author.rate')}
              </AppText>
              <View style={styles.stars}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <Pressable
                    key={value}
                    style={styles.starHit}
                    onPress={async () => {
                      await rateAuthor(author.id, value);
                      load();
                    }}
                  >
                    <AppText
                      style={styles.star}
                      color={value <= (author.userRating ?? 0) ? colors.accent : colors.textMuted}
                    >
                      ★
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          </View>
          <AppText variant="sectionTitle">{t('author.books')}</AppText>
          {error ? <AppText color={colors.danger}>{error}</AppText> : null}
        </View>
      }
      renderItem={({ item }) => (
        <BookCard book={{ ...item, authorName: undefined }} width={coverWidth} hideAuthor />
      )}
    />
  );
}

const styles = StyleSheet.create({
  pad: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  header: {
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.s12,
  },
  identity: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  meta: {
    flex: 1,
    gap: spacing.xs,
  },
  portrait: {
    width: 88,
    height: 112,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  portraitImage: {
    width: 88,
    height: 112,
  },
  block: {
    gap: spacing.xs,
  },
  stars: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  starHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: {
    fontSize: 28,
    lineHeight: 32,
  },
  barLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  row: {
    justifyContent: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
});
