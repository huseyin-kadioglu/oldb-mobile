import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getBooksByPublishYear } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import { BookCard } from '@/src/components/BookCard';
import { AppText, BookCover, LoadingBlock, SecondaryButton } from '@/src/components/ui';
import type { BookDto } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

export default function YearScreen() {
  const { year } = useLocalSearchParams<{ year: string }>();
  const publishYear = Array.isArray(year) ? year[0] : year;
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const navigation = useNavigation();
  const [books, setBooks] = useState<BookDto[]>([]);
  const [winner, setWinner] = useState<BookDto | null>(null);
  const [laureate, setLaureate] = useState<string | null>(null);
  const [portrait, setPortrait] = useState<string | null>(null);
  const [authorId, setAuthorId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!publishYear) return;
    setError(null);
    try {
      const page = await getBooksByPublishYear(publishYear);
      const list = page.books ?? [];
      const highlighted = page.nobelPrizeWinner ?? null;
      setWinner(highlighted);
      setLaureate(page.author?.name ?? highlighted?.authorName ?? null);
      setPortrait(resolveMediaUrl(page.author?.portrait));
      setAuthorId(page.author?.id ?? highlighted?.authorId ?? null);
      setBooks(
        highlighted ? list.filter((book) => book.id !== highlighted.id) : list
      );
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
    }
  }, [publishYear, t]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: publishYear ?? '' });
  }, [navigation, publishYear]);

  useEffect(() => {
    setBooks([]);
    setWinner(null);
    setLoading(true);
  }, [publishYear]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading && books.length === 0 && !winner) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingBlock />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.pad}
    >
      <AppText color={colors.textSecondary}>
        {t('year.count', { count: books.length + (winner ? 1 : 0) })}
      </AppText>
      {error ? (
        <View style={{ gap: spacing.s12 }}>
          <AppText color={colors.danger}>{error}</AppText>
          <SecondaryButton label={t('common.retry')} onPress={load} />
        </View>
      ) : null}

      {winner ? (
        <View style={[styles.nobel, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <AppText variant="caption" color={colors.accent}>
            {t('year.nobel', { year: publishYear })}
          </AppText>
          <View style={styles.nobelBody}>
            <BookCover uri={winner.coverUrl} width={84} height={126} />
            <View style={styles.nobelText}>
              <Pressable onPress={() => router.push(`/book/${winner.id}`)}>
                <AppText variant="bookTitle">{winner.title}</AppText>
              </Pressable>
              {laureate ? (
                <Pressable
                  onPress={() =>
                    authorId &&
                    router.push({ pathname: '/author/[id]', params: { id: String(authorId) } })
                  }
                >
                  <AppText color={colors.primary}>{laureate}</AppText>
                </Pressable>
              ) : null}
              <AppText color={colors.textSecondary}>
                {t('year.nobelText', { name: laureate ?? t('year.authorFallback'), year: publishYear })}
              </AppText>
            </View>
            {portrait ? (
              <Image source={{ uri: portrait }} style={styles.portrait} contentFit="cover" />
            ) : null}
          </View>
        </View>
      ) : null}

      <AppText variant="sectionTitle">{t('year.books', { year: publishYear })}</AppText>
      {books.length === 0 && !winner ? (
        <AppText color={colors.textMuted}>{t('year.empty')}</AppText>
      ) : books.length > 0 ? (
        <View style={styles.grid}>
          {books.map((book) => (
            <BookCard key={book.id} book={book} width={84} />
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pad: {
    padding: spacing.md,
    gap: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  nobel: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  nobelBody: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  nobelText: {
    flex: 1,
    gap: spacing.xs,
  },
  portrait: {
    width: 64,
    height: 80,
    borderRadius: radii.md,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
