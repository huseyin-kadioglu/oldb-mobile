import React, { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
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
import { BookCard } from '@/src/components/BookCard';
import { CurrentlyReadingCard } from '@/src/components/CurrentlyReadingCard';
import { ProgressModal } from '@/src/components/ProgressModal';
import { RankedBookRail } from '@/src/components/RankedBookRail';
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
import { useDataRefresh } from '@/src/context/DataRefreshContext';
import {
  isCurrentlyReading,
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
import { mondayWeek, toIso, weekdayLetters } from '@/src/domain/week';
import { radii, spacing } from '@/src/theme';

function localeTag(): string {
  return i18n.language?.startsWith('en') ? 'en' : 'tr';
}

function formatCount(value: number): string {
  return new Intl.NumberFormat(localeTag()).format(value);
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const { generation, invalidate } = useDataRefresh();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [history, setHistory] = useState<ReadCheckinHistory | null>(null);
  const [checkedIn, setCheckedIn] = useState(false);
  const [checkinBusy, setCheckinBusy] = useState(false);
  const [streakCount, setStreakCount] = useState<number | null>(null);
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
      setStreakCount(
        checkin.readingStreak ?? summary.readingStreak ?? week?.readingStreak ?? 0
      );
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
    }, [load, generation])
  );

  const reading = (profile?.continueReading ?? []).filter(
    (book) =>
      readingBookId(book) != null &&
      isCurrentlyReading({
        currentPage: book.currentPage,
        readingStartedAt: book.readingStartedAt,
      })
  );

  const year = new Date().getFullYear();
  const goal = profile?.yearlyBookGoal ?? 0;
  const readThisYear = profile?.bookReadThisYear ?? 0;
  const goalPercent =
    goal > 0 ? Math.min(100, Math.round((readThisYear / goal) * 100)) : 0;
  const streak = streakCount ?? profile?.readingStreak ?? history?.readingStreak ?? 0;
  const greetingName = user?.profileName || user?.username;
  const greeting = t('home.greeting', {
    name: greetingName ? `, ${greetingName}` : '',
  });
  const weekDays = mondayWeek();
  const letters = weekdayLetters(i18n.language);
  const checkedDates = new Set(history?.dates ?? []);

  const toggleCheckIn = async () => {
    if (checkinBusy) return;
    setCheckinBusy(true);
    try {
      const next = !checkedIn;
      const result = await setDailyReadCheckin(next);
      setCheckedIn(!!(result.checkedIn ?? result.checkedInToday ?? next));
      if (typeof result.readingStreak === 'number') {
        setStreakCount(result.readingStreak);
      }
      await load();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setCheckinBusy(false);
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

      <View
        style={[
          styles.panel,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.statTop}>
          <IconWell name="fire" />
          <View style={styles.statCopy}>
            <AppText variant="caption" color={colors.textSecondary}>
              {t('home.dailyReading')}
            </AppText>
            <AppText variant="bookTitle">
              {t('home.streakDays', { count: formatCount(streak) })}
            </AppText>
          </View>
          <View style={styles.goalCopy}>
            <AppText variant="caption" color={colors.textSecondary}>
              {t('home.yearlyGoal', { year })}
            </AppText>
            {goal > 0 ? (
              <View style={styles.goalLine}>
                <AppText variant="bookTitle" numberOfLines={1} style={styles.goalRatio}>
                  {t('home.goalRatio', {
                    read: formatCount(readThisYear),
                    goal: formatCount(goal),
                  })}
                </AppText>
                <AppText variant="caption" color={colors.textMuted}>
                  {t('home.percent', { value: goalPercent })}
                </AppText>
              </View>
            ) : (
              <AppText variant="bookTitle">{t('home.noGoal')}</AppText>
            )}
          </View>
        </View>
        {goal > 0 ? <ProgressBar value={goalPercent} compact /> : null}
        <View style={styles.weekRow}>
          {weekDays.map((iso, index) => {
            const active = checkedDates.has(iso) || (checkedIn && iso === toIso(new Date()));
            return (
              <View key={iso} style={styles.weekDay}>
                <AppText variant="caption" color={colors.textMuted}>
                  {letters[index]}
                </AppText>
                <View
                  style={[
                    styles.dayMark,
                    {
                      backgroundColor: active ? colors.accent : colors.surfaceElevated,
                      borderColor: active ? colors.accent : colors.border,
                    },
                  ]}
                >
                  {active ? (
                    <FontAwesome name="check" size={9} color={colors.primaryContrast} />
                  ) : null}
                </View>
              </View>
            );
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={checkedIn ? t('home.checkedIn') : t('home.checkIn')}
            onPress={toggleCheckIn}
            disabled={checkinBusy}
            style={({ pressed }) => [
              styles.checkIn,
              {
                backgroundColor: checkedIn ? colors.surfaceElevated : colors.accent,
                borderColor: checkedIn ? colors.border : colors.accent,
                opacity: checkinBusy ? 0.6 : pressed ? 0.82 : 1,
              },
            ]}
          >
            <AppText
              variant="caption"
              color={checkedIn ? colors.textSecondary : colors.primaryContrast}
              numberOfLines={1}
            >
              {checkedIn ? t('home.checkedIn') : t('home.checkIn')}
            </AppText>
          </Pressable>
        </View>
      </View>

      {reading.length > 0 ? (
        <View
          style={[
            styles.panel,
            styles.readingPanel,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.readingHead}>
            <AppText variant="sectionTitle" style={styles.readingTitle}>
              {t('home.currentlyReading')}
            </AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              {t('library.bookCount', { count: reading.length })}
            </AppText>
          </View>
          {reading.map((book) => {
            const id = readingBookId(book);
            return (
              <CurrentlyReadingCard
                key={String(id)}
                chevron
                book={book}
                onPress={() => setProgressBook(book)}
              />
            );
          })}
        </View>
      ) : (
        <>
          <AppText variant="sectionTitle">{t('home.currentlyReading')}</AppText>
          <EmptyState message={t('home.noCurrentBook')} />
          <PrimaryButton
            label={t('home.startFromDiscover')}
            onPress={() => router.push('/(tabs)/discover')}
          />
          <SecondaryButton
            label={t('home.openLibrary')}
            onPress={() => router.push('/(tabs)/library')}
          />
        </>
      )}

      <RankedBookRail
        shelf={feed?.mostReadThisWeek}
        titleFallback={t('home.mostReadWeek')}
        seeAllHref="/ranking/most-read-week"
      />
      <BookRail title={t('home.editorPicks')} books={feed?.stoaPicks} />
      <BookRail
        title={t('home.fromAuthor')}
        subtitle={feed?.mostReadAuthorName || undefined}
        books={feed?.fromMostReadAuthor}
        onSeeAll={
          feed?.mostReadAuthorId
            ? () =>
                router.push({
                  pathname: '/author/[id]',
                  params: { id: String(feed.mostReadAuthorId) },
                })
            : undefined
        }
      />
      {(feed?.editorialShelves ?? []).map((shelf) => (
        <BookRail
          key={shelf.id}
          title={shelf.title || t('home.editorialShelf')}
          subtitle={shelf.description || undefined}
          books={shelf.books}
          onSeeAll={() =>
            router.push({ pathname: '/collection/[id]', params: { id: String(shelf.id) } })
          }
        />
      ))}

      {/* Curated bestsellers + OLDB most-read — below personal rails so they don't dominate */}
      <RankedBookRail
        shelf={feed?.bestsellersWeekly}
        titleFallback={t('home.bestsellersWeekly')}
        seeAllHref="/ranking/bestsellers-weekly"
      />
      <RankedBookRail
        shelf={feed?.libraryEssentials}
        titleFallback={t('home.libraryEssentials')}
        seeAllHref="/ranking/library"
      />
      <RankedBookRail
        shelf={feed?.mostFavourited}
        titleFallback={t('home.mostFavourited')}
        seeAllHref="/ranking/favourites"
      />
      <RankedBookRail
        shelf={feed?.readersRadar}
        titleFallback={t('home.readersRadar')}
        seeAllHref="/ranking/radar"
      />
      <RankedBookRail
        shelf={feed?.mostReadAllTime}
        titleFallback={t('home.mostReadAllTime')}
        seeAllHref="/ranking/most-read-all"
      />
      <RankedBookRail
        shelf={feed?.topRated}
        titleFallback={t('home.topRated')}
        seeAllHref="/ranking/top-rated"
      />
      <RankedBookRail
        shelf={feed?.bestsellersMonthly}
        titleFallback={t('home.bestsellersMonthly')}
        seeAllHref="/ranking/bestsellers-monthly"
      />
      <RankedBookRail
        shelf={feed?.mostReadThisMonth}
        titleFallback={t('home.mostReadMonth')}
        seeAllHref="/ranking/most-read-month"
      />
      <RankedBookRail
        shelf={feed?.mostReadThisYear}
        titleFallback={t('home.mostReadYear')}
        seeAllHref="/ranking/most-read-year"
      />

      <ReviewRail reviews={feed?.popularReviews} />

      <ProgressModal
        visible={!!progressBook}
        book={progressBook}
        onClose={() => setProgressBook(null)}
        onSaved={async () => {
          await load();
          invalidate(['home', 'library', 'profile', 'book', 'author']);
        }}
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

function IconWell({ name }: { name: React.ComponentProps<typeof FontAwesome>['name'] }) {
  const colors = useThemeColors();
  return (
    <View style={[styles.iconWell, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
      <FontAwesome name={name} size={14} color={colors.primary} />
    </View>
  );
}

function BookRail({
  title,
  subtitle,
  books,
  onSeeAll,
}: {
  title: string;
  subtitle?: string;
  books?: CommunityBook[] | null;
  onSeeAll?: () => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const items = (books ?? []).filter((book) => book?.id != null);
  if (items.length === 0) return null;

  return (
    <View style={styles.rail}>
      <View style={styles.railHead}>
        <AppText variant="sectionTitle" style={styles.railTitle}>
          {title}
        </AppText>
        {onSeeAll ? (
          <Pressable onPress={onSeeAll} hitSlop={8} style={styles.seeAll}>
            <AppText variant="caption" color={colors.primary}>
              {t('home.seeAll')}
            </AppText>
            <FontAwesome name="chevron-right" size={10} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>
      {subtitle ? (
        <AppText variant="caption" color={colors.textSecondary}>
          {subtitle}
        </AppText>
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.railRow}
      >
        {items.map((book) => (
          <BookCard
            key={book.id}
            book={{
              id: book.id,
              title: book.title,
              coverUrl: book.coverUrl,
              authorName: book.authorName ?? undefined,
              readCount: book.readCount,
              libraryCount: book.libraryCount,
              likeCount: book.likeCount,
            }}
            width={72}
            hideAuthor
            hideRating
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  padded: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.s12,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  panel: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: spacing.s12,
    gap: spacing.sm,
  },
  readingPanel: {
    gap: spacing.sm,
  },
  readingHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  readingTitle: {
    flex: 1,
    fontSize: 18,
  },
  statTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statCopy: {
    flex: 1,
    gap: 2,
  },
  goalCopy: {
    alignItems: 'flex-end',
    gap: 2,
    maxWidth: '46%',
  },
  goalLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  goalRatio: {
    flexShrink: 1,
  },
  iconWell: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  weekDay: {
    alignItems: 'center',
    gap: spacing.xs,
    width: 22,
  },
  dayMark: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkIn: {
    marginLeft: 'auto',
    minHeight: 36,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.s12,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
    gap: spacing.xs,
    minHeight: 32,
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
