import { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  getDailyReadCheckin,
  getHomeFeed,
  getProfileSummary,
  getReadCheckins,
  setDailyReadCheckin,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { CurrentlyReadingCard } from '@/src/components/CurrentlyReadingCard';
import { ProgressModal } from '@/src/components/ProgressModal';
import {
  AppText,
  BookCover,
  EmptyState,
  LoadingBlock,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import {
  readingBookId,
  type CommunityBook,
  type CommunityReview,
  type ContinueReadingBook,
  type HomeFeed,
  type ProfileSummary,
  type ReadCheckinHistory,
} from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';
import { radii, spacing } from '@/src/theme';

function localeTag(): string {
  return i18n.language?.startsWith('en') ? 'en' : 'tr';
}

function formatCount(value: number): string {
  return new Intl.NumberFormat(localeTag()).format(value);
}

function toIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function eachIso(from: string, to: string): string[] {
  const start = parseIso(from);
  const end = parseIso(to);
  const days: string[] = [];
  for (let cursor = new Date(start); cursor <= end && days.length < 7; ) {
    days.push(toIso(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function fallbackWeek(): string[] {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 6);
  return eachIso(toIso(start), toIso(today));
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [history, setHistory] = useState<ReadCheckinHistory | null>(null);
  const [checkedIn, setCheckedIn] = useState(false);
  const [progressBook, setProgressBook] = useState<ContinueReadingBook | null>(
    null
  );

  const load = useCallback(async () => {
    if (!isAuthenticated) {
      setProfile(null);
      setFeed(null);
      setHistory(null);
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const username = user?.username;
      const [summary, checkin, week, homeFeed] = await Promise.all([
        getProfileSummary(),
        getDailyReadCheckin(),
        username
          ? getReadCheckins(username, 'week').catch(() => null)
          : Promise.resolve(null),
        getHomeFeed().catch(() => null),
      ]);
      setProfile(summary);
      setHistory(week);
      setFeed(homeFeed);
      setCheckedIn(!!(checkin.checkedIn ?? checkin.checkedInToday));
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthenticated, t, user?.username]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  const reading = (profile?.continueReading ?? []).filter(
    (book) => (book.currentPage ?? 0) > 0 && readingBookId(book) != null
  );

  const year = new Date().getFullYear();
  const goal = profile?.yearlyBookGoal ?? 0;
  const readThisYear = profile?.bookReadThisYear ?? 0;
  const goalPercent =
    goal > 0 ? Math.min(100, Math.round((readThisYear / goal) * 100)) : 0;
  const streak = profile?.readingStreak ?? history?.readingStreak ?? 0;
  const greetingName = user?.profileName || user?.username;
  const greeting = t('home.greeting', {
    name: greetingName ? `, ${greetingName}` : '',
  });
  const weekDays =
    history?.from && history?.to
      ? eachIso(history.from, history.to)
      : fallbackWeek();
  const checkedDates = new Set(history?.dates ?? []);

  const toggleCheckIn = async () => {
    try {
      const next = !checkedIn;
      const result = await setDailyReadCheckin(next);
      setCheckedIn(!!(result.checkedIn ?? result.checkedInToday ?? next));
      await load();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    }
  };

  if (!isAuthenticated) {
    return (
      <View style={[styles.padded, { backgroundColor: colors.background }]}>
        <AppText variant="brand">{t('brand.name')}</AppText>
        <AppText color={colors.textSecondary}>{t('auth.welcome')}</AppText>
        <PrimaryButton
          label={t('auth.login')}
          onPress={() => router.push('/(auth)/login')}
        />
        <SecondaryButton
          label={t('auth.signup')}
          onPress={() => router.push('/(auth)/signup')}
        />
      </View>
    );
  }

  if (loading && !profile) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingBlock />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.padded}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          tintColor={colors.primary}
        />
      }
    >
      <AppText color={colors.textSecondary}>{greeting}</AppText>

      {error ? <AppText color={colors.danger}>{error}</AppText> : null}

      <View style={styles.statRow}>
        <View
          style={[
            styles.panel,
            styles.statCard,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <AppText variant="caption" color={colors.textSecondary}>
            {t('home.streak')}
          </AppText>
          <AppText variant="sectionTitle">
            {t('home.streakDays', { count: formatCount(streak) })}
          </AppText>
        </View>
        <View
          style={[
            styles.panel,
            styles.statCard,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <AppText variant="caption" color={colors.textSecondary}>
            {t('home.yearlyGoal', { year })}
          </AppText>
          {goal > 0 ? (
            <>
              <AppText variant="sectionTitle">
                {t('home.goalProgress', {
                  read: formatCount(readThisYear),
                  goal: formatCount(goal),
                })}
              </AppText>
              <ProgressBar value={goalPercent} />
            </>
          ) : (
            <AppText variant="sectionTitle">{t('home.noGoal')}</AppText>
          )}
        </View>
      </View>

      <View
        style={[
          styles.panel,
          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
        ]}
      >
        <View style={styles.weekHeader}>
          <AppText variant="caption" color={colors.textSecondary}>
            {t('home.weekActivity')}
          </AppText>
          <Pressable onPress={toggleCheckIn} hitSlop={8}>
            <AppText variant="caption" color={colors.primary}>
              {checkedIn ? t('home.checkedIn') : t('home.checkIn')}
            </AppText>
          </Pressable>
        </View>
        <View style={styles.weekRow}>
          {weekDays.map((iso) => {
            const active = checkedDates.has(iso) || (checkedIn && iso === toIso(new Date()));
            const label = new Intl.DateTimeFormat(localeTag(), {
              weekday: 'narrow',
            }).format(parseIso(iso));
            return (
              <View key={iso} style={styles.weekDay}>
                <AppText variant="caption" color={colors.textMuted}>
                  {label}
                </AppText>
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor: active ? colors.accent : colors.border,
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>
      </View>

      <AppText variant="sectionTitle">{t('home.currentlyReading')}</AppText>
      {reading.length > 0 ? (
        reading.map((book) => {
          const id = readingBookId(book);
          return (
            <CurrentlyReadingCard
              key={String(id)}
              book={book}
              onPressBook={() => router.push(`/book/${id}`)}
              onUpdateProgress={() => setProgressBook(book)}
            />
          );
        })
      ) : (
        <EmptyState message={t('home.noCurrentBook')} />
      )}

      <BookRail title={t('home.editorPicks')} books={feed?.stoaPicks} />
      <BookRail
        title={
          feed?.mostReadAuthorName
            ? t('home.fromAuthor', { name: feed.mostReadAuthorName })
            : t('home.fromAuthorFallback')
        }
        books={feed?.fromMostReadAuthor}
      />
      <BookRail
        title={
          feed?.favoriteGenreLabel
            ? t('home.fromGenre', { genre: feed.favoriteGenreLabel })
            : t('profile.genres')
        }
        books={feed?.fromFavoriteGenres}
      />
      <BookRail title={t('home.becauseYouRead')} books={feed?.becauseYouRead} />
      <BookRail title={t('home.discussed')} books={feed?.discussed} />
      <ReviewRail reviews={feed?.popularReviews} />

      <ProgressModal
        visible={!!progressBook}
        book={progressBook}
        onClose={() => setProgressBook(null)}
        onSaved={load}
      />
    </ScrollView>
  );
}

function ReviewRail({ reviews }: { reviews?: CommunityReview[] | null }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const items = (reviews ?? []).filter((review) => review.bookId != null).slice(0, 3);
  if (items.length === 0) return null;
  return (
    <View style={styles.rail}>
      <AppText variant="sectionTitle">{t('home.popularReviews')}</AppText>
      {items.map((review) => (
        <Pressable
          key={`${review.bookId}-${review.username}`}
          style={styles.reviewRow}
          onPress={() => review.bookId && router.push(`/book/${review.bookId}`)}
        >
          <BookCover uri={review.coverUrl} width={40} height={60} />
          <View style={styles.reviewMeta}>
            <AppText numberOfLines={1}>{review.title}</AppText>
            {review.spoiler ? (
              <AppText variant="caption" color={colors.accent}>
                {t('comment.spoiler')}
              </AppText>
            ) : review.comment ? (
              <AppText color={colors.textSecondary} numberOfLines={2}>
                {review.comment}
              </AppText>
            ) : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function BookRail({
  title,
  books,
}: {
  title: string;
  books?: CommunityBook[] | null;
}) {
  const colors = useThemeColors();
  const router = useRouter();
  const items = (books ?? []).filter((book) => book?.id != null);
  if (items.length === 0) return null;

  return (
    <View style={styles.rail}>
      <AppText variant="sectionTitle">{title}</AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.railRow}
      >
        {items.map((book) => (
          <Pressable
            key={book.id}
            style={styles.railItem}
            onPress={() => router.push(`/book/${book.id}`)}
          >
            <BookCover uri={book.coverUrl} width={72} height={108} />
            <AppText variant="caption" numberOfLines={2}>
              {book.title}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  padded: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statCard: {
    flex: 1,
  },
  panel: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekDay: {
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  rail: {
    gap: spacing.sm,
  },
  reviewRow: {
    flexDirection: 'row',
    gap: spacing.s12,
    alignItems: 'center',
  },
  reviewMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  railRow: {
    gap: spacing.sm,
  },
  railItem: {
    width: 72,
    gap: spacing.xs,
  },
});
