import { useCallback, useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  createShowcase,
  deleteShowcase,
  followUser,
  getFollowStats,
  getProfileBookList,
  getProfileSummary,
  getProfileSummaryByUsername,
  getReadCheckins,
  unfollowUser,
  updateProfile,
  uploadAvatar,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import { ActivitySentence } from '@/src/components/ActivitySentence';
import { CurrentlyReadingCard } from '@/src/components/CurrentlyReadingCard';
import { FeaturedBooksSheet } from '@/src/components/FeaturedBooksSheet';
import { ProgressModal } from '@/src/components/ProgressModal';
import {
  AppText,
  BookCover,
  Field,
  LoadingBlock,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import {
  finishedActivities,
  reviewsByDate,
  activityFeed,
} from '@/src/domain/profileLists';
import { mondayWeek, weekdayLetters } from '@/src/domain/week';
import { readingBookId, type BookDto, type ContinueReadingBook, type FeaturedBook } from '@/src/domain/types';
import type {
  FollowStats,
  ProfileActivity,
  ProfileReview,
  ProfileSummary,
  ReadCheckinHistory,
} from '@/src/domain/types';
import { useReduceMotion } from '@/src/hooks/useReduceMotion';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';
import { radii, spacing } from '@/src/theme';

function uniqueBooks(books: BookDto[]): BookDto[] {
  const seen = new Set<number>();
  const next: BookDto[] = [];
  for (const book of books) {
    if (book?.id == null || seen.has(book.id)) continue;
    seen.add(book.id);
    next.push(book);
  }
  return next;
}

function localeTag(): string {
  return i18n.language?.startsWith('en') ? 'en' : 'tr';
}

function formatCount(value: number): string {
  return new Intl.NumberFormat(localeTag()).format(value);
}

function formatDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(localeTag(), { dateStyle: 'medium' }).format(date);
}

export function ProfileView({ username }: { username?: string }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const { user, isAuthenticated, patchUser } = useAuth();
  const own = !username || username === user?.username;

  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [follow, setFollow] = useState<FollowStats | null>(null);
  const [history, setHistory] = useState<ReadCheckinHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [goal, setGoal] = useState('');
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quote, setQuote] = useState('');
  const [busy, setBusy] = useState(false);
  const [progressBook, setProgressBook] = useState<ContinueReadingBook | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [shelfFavorites, setShelfFavorites] = useState<BookDto[] | null>(null);
  const [section, setSection] = useState<'overview' | 'books' | 'reviews' | 'activity'>('overview');
  const [featured, setFeatured] = useState<FeaturedBook[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const reduceMotion = useReduceMotion();
  const { width: windowWidth } = useWindowDimensions();
  const slot = Math.floor((windowWidth - spacing.screen * 2 - spacing.sm * 3) / 4);
  const slotHeight = Math.round(slot * 1.5);
  const avatarSource = profile?.avatarUrl || (own ? user?.avatarUrl : null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarSource]);

  useEffect(() => {
    setFeatured(profile?.featuredBooks ?? []);
  }, [profile]);

  const load = useCallback(async () => {
    const handle = own ? user?.username : username;
    if (!handle && own && !isAuthenticated) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const summary = own
        ? await getProfileSummary()
        : await getProfileSummaryByUsername(handle || username || '');
      setProfile(summary);
      const name = summary.username || handle;
      const [stats, week, favorites] = await Promise.all([
        name ? getFollowStats(name).catch(() => null) : Promise.resolve(null),
        name ? getReadCheckins(name, 'week').catch(() => null) : Promise.resolve(null),
        name ? getProfileBookList(name, 'favorites').catch(() => null) : Promise.resolve(null),
      ]);
      setFollow(stats);
      setHistory(week);
      setShelfFavorites(Array.isArray(favorites) ? uniqueBooks(favorites) : null);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, own, t, user?.username, username]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  const saveProfile = async () => {
    const yearly = goal.trim() === '' ? 0 : Number(goal);
    if (!Number.isFinite(yearly) || yearly < 0) {
      setError(t('profile.invalidGoal'));
      return;
    }
    setBusy(true);
    setError(null);
    Keyboard.dismiss();
    try {
      const next = await updateProfile({
        bio,
        location,
        yearlyBookGoal: yearly,
      });
      setProfile(next);
      setEditing(false);
      await load();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

  const pickAvatar = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(t('profile.photoPermission'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setBusy(true);
    setError(null);
    try {
      const next = await uploadAvatar({
        uri: asset.uri,
        name: asset.fileName || 'avatar.jpg',
        type: asset.mimeType || 'image/jpeg',
      });
      setProfile(next);
      if (next.avatarUrl) await patchUser({ avatarUrl: next.avatarUrl });
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

  const toggleFollow = async () => {
    const name = profile?.username || username;
    if (!name) return;
    setBusy(true);
    try {
      const next = follow?.following
        ? await unfollowUser(name)
        : await followUser(name);
      setFollow(next);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

  if (!isAuthenticated && own) {
    return (
      <View style={[styles.padded, { backgroundColor: colors.background }]}>
        <AppText color={colors.textSecondary}>{t('profile.guestHint')}</AppText>
        <PrimaryButton label={t('auth.login')} onPress={() => router.push('/(auth)/login')} />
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

  const avatar = resolveMediaUrl(avatarSource);
  const reading = (profile?.continueReading ?? []).filter(
    (book) => (book.currentPage ?? 0) > 0 && readingBookId(book) != null
  );
  const showcases = profile?.showcases ?? [];
  const week = mondayWeek();
  const letters = weekdayLetters(i18n.language);
  const favorites = shelfFavorites ?? uniqueBooks(profile?.favoriteBooks ?? []);
  const quoteShowcase = showcases.find((item) => item.quote?.trim()) ?? showcases[0];
  const reviewList = reviewsByDate(profile?.reviews ?? []);
  const historyList = finishedActivities(profile?.recentActivity ?? []);
  const activityList = activityFeed(profile?.recentActivity ?? []);
  const shopping = profile?.shoppingBooks ?? [];
  const listUser = profile?.username || user?.username || username;

  const openList = (screen: '/reviews/[username]' | '/history/[username]' | '/activity/[username]') => {
    if (!listUser) return;
    router.push({ pathname: screen, params: { username: listUser } });
  };

  const displayName = profile?.profileName || profile?.username || username;
  const usernameHandle = profile?.username;
  const showUsername =
    !!usernameHandle &&
    usernameHandle.trim().toLocaleLowerCase() !== (displayName || '').trim().toLocaleLowerCase();

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.padded}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      stickyHeaderIndices={[1]}
    >
      <View style={styles.topBlock}>
        <View style={styles.header}>
          <Pressable
            disabled={!own || !editing || busy}
            onPress={pickAvatar}
            style={[styles.avatar, { borderColor: colors.accent, backgroundColor: colors.surface }]}
          >
            {avatar && !avatarFailed ? (
              <Image
                source={{ uri: avatar }}
                style={styles.avatarImage}
                contentFit="cover"
                onError={() => setAvatarFailed(true)}
              />
            ) : (
              <AppText style={styles.avatarInitials}>{initials(displayName)}</AppText>
            )}
          </Pressable>
          <View style={styles.headerText}>
            <AppText style={styles.displayName} numberOfLines={1}>
              {displayName}
            </AppText>
            {showUsername ? (
              <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                @{usernameHandle}
              </AppText>
            ) : null}
            <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
              {formatCount(follow?.followerCount ?? 0)} {t('profile.followers').toLocaleLowerCase()}
              {' · '}
              {formatCount(follow?.followingCount ?? 0)} {t('profile.following').toLocaleLowerCase()}
            </AppText>
          </View>
          {own ? (
            <Pressable
              onPress={() => {
                setBio(profile?.bio ?? '');
                setLocation(profile?.location ?? '');
                setGoal(profile?.yearlyBookGoal != null ? String(profile.yearlyBookGoal) : '');
                setEditing(true);
              }}
              accessibilityLabel={t('profile.edit')}
              style={[styles.editIcon, { borderColor: colors.border }]}
            >
              <FontAwesome name="pencil" size={12} color={colors.textSecondary} />
            </Pressable>
          ) : isAuthenticated ? (
            <Pressable
              onPress={toggleFollow}
              disabled={busy}
              style={[styles.editButton, { borderColor: colors.primary }]}
            >
              <AppText variant="caption" color={colors.primary}>
                {follow?.following ? t('profile.followingState') : t('profile.follow')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        {profile?.bio || profile?.location ? (
          <View style={styles.identityMeta}>
            {profile?.bio ? (
              <AppText variant="caption" color={colors.textSecondary} numberOfLines={3}>
                {profile.bio}
              </AppText>
            ) : null}
            {profile?.location ? (
              <View style={styles.locationRow}>
                <FontAwesome name="map-marker" size={11} color={colors.textSecondary} />
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                  {profile.location}
                </AppText>
              </View>
            ) : null}
          </View>
        ) : null}
        <View style={[styles.stats, { borderColor: colors.border }]}>
          <Stat label={t('profile.statsBooks')} value={formatCount(profile?.bookRead ?? 0)} />
          <Stat label={t('profile.thisYear')} value={formatCount(profile?.bookReadThisYear ?? 0)} />
          <Stat label={t('profile.pages')} value={formatCount(profile?.totalPagesRead ?? 0)} />
          <Stat label={t('profile.statsStreak')} value={formatCount(profile?.readingStreak ?? 0)} />
        </View>
      </View>

      <View style={[styles.tabs, { borderColor: colors.border, backgroundColor: colors.background }]}>
        {(
          [
            ['overview', t('profile.overview')],
            ['books', t('profile.books')],
            ['reviews', t('profile.reviews')],
            ['activity', t('profile.activityTab')],
          ] as const
        ).map(([id, label]) => {
          const active = section === id;
          return (
            <Pressable
              key={id}
              onPress={() => setSection(id)}
              style={[styles.tab, active ? { borderBottomColor: colors.primary } : null]}
            >
              <AppText variant="caption" color={active ? colors.primary : colors.textSecondary} numberOfLines={1}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {error ? <AppText color={colors.danger}>{error}</AppText> : null}

      {editing ? (
        <View style={styles.block}>
          {profile?.username ? (
            <AppText variant="caption" color={colors.textSecondary}>
              {t('profile.username')}: @{profile.username}
            </AppText>
          ) : null}
          {profile?.email || user?.email ? (
            <AppText variant="caption" color={colors.textSecondary}>
              {t('profile.email')}: {profile?.email || user?.email}
            </AppText>
          ) : null}
          <Field
            label={t('profile.bio')}
            value={bio}
            onChangeText={setBio}
            autoCapitalize="sentences"
            multiline
          />
          <Field
            label={t('profile.location')}
            value={location}
            onChangeText={setLocation}
            autoCapitalize="words"
          />
          <Field
            label={t('profile.goal')}
            value={goal}
            onChangeText={setGoal}
            keyboardType="numeric"
          />
          <Pressable onPress={pickAvatar} disabled={busy}>
            <AppText variant="caption" color={colors.primary}>
              {t('profile.changePhoto')}
            </AppText>
          </Pressable>
          <Pressable onPress={Keyboard.dismiss}>
            <AppText variant="caption" color={colors.textSecondary}>
              {t('common.done')}
            </AppText>
          </Pressable>
          <PrimaryButton label={t('common.save')} onPress={saveProfile} loading={busy} />
          <SecondaryButton
            label={t('common.cancel')}
            onPress={() => {
              Keyboard.dismiss();
              setEditing(false);
            }}
          />
        </View>
      ) : null}

      {section === 'overview' ? (
        <View style={styles.block}>
          {quoteShowcase?.quote ? (
            <View style={styles.block}>
              <AppText style={styles.quote}>“{quoteShowcase.quote}”</AppText>
              {quoteShowcase.title ? (
                <AppText variant="caption" color={colors.textSecondary}>
                  {quoteShowcase.title}
                </AppText>
              ) : null}
            </View>
          ) : own ? (
            <Pressable onPress={() => setQuoteOpen(true)} hitSlop={8} style={styles.iconHit}>
              <AppText variant="caption" color={colors.primary}>{t('profile.addQuote')}</AppText>
            </Pressable>
          ) : null}
          {own || featured.length > 0 ? (
            <View style={styles.tightBlock}>
              <View style={styles.rowBetween}>
                <AppText style={styles.sectionLabel}>{t('profile.favoriteBooks')}</AppText>
                {own ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('profile.edit')}
                    onPress={() => setPickerOpen(true)}
                    hitSlop={8}
                    style={styles.iconHit}
                  >
                    <FontAwesome name="pencil" size={13} color={colors.textSecondary} />
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.coverRow}>
                {(own ? Array.from({ length: 4 }, (_, index) => featured[index] ?? null) : featured).map(
                  (book, index) =>
                    book ? (
                      <Pressable
                        key={book.id}
                        accessibilityRole="button"
                        accessibilityLabel={book.title}
                        onPress={() => router.push(`/book/${book.id}`)}
                        style={({ pressed }) => [
                          styles.coverShadow,
                          { transform: [{ scale: pressed && !reduceMotion ? 0.97 : 1 }] },
                        ]}
                      >
                        <BookCover uri={book.coverUrl} width={slot} height={slotHeight} />
                      </Pressable>
                    ) : (
                      <Pressable
                        key={`empty-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={t('profile.edit')}
                        onPress={() => setPickerOpen(true)}
                        style={[
                          styles.placeholder,
                          { width: slot, height: slotHeight, borderColor: colors.border },
                        ]}
                      >
                        <AppText color={colors.textMuted}>+</AppText>
                      </Pressable>
                    )
                )}
              </View>
            </View>
          ) : null}
          {own && editing
            ? showcases.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={async () => {
                    await deleteShowcase(item.id);
                    load();
                  }}
                >
                  <AppText variant="caption" color={colors.danger}>
                    {t('profile.remove')}
                  </AppText>
                </Pressable>
              ))
            : null}
          {reading.length > 0 ? (
            <View
              style={[
                styles.readingPanel,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.readingHead}>
                <AppText style={styles.sectionLabel}>
                  {t('profile.reading')}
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
                    onPress={() => {
                      if (own) {
                        setProgressBook(book);
                        return;
                      }
                      if (id != null) router.push(`/book/${id}`);
                    }}
                  />
                );
              })}
            </View>
          ) : null}
          <View style={styles.block}>
            <AppText variant="sectionTitle">{t('profile.readingStats')}</AppText>
            {(profile?.yearlyBookGoal ?? 0) > 0 ? (
              <View style={styles.block}>
                <AppText variant="caption" color={colors.textSecondary}>
                  {t('home.yearlyGoal', { year: new Date().getFullYear() })}
                </AppText>
                <AppText>
                  {t('home.goalRatio', {
                    read: formatCount(profile?.bookReadThisYear ?? 0),
                    goal: formatCount(profile?.yearlyBookGoal ?? 0),
                  })}
                </AppText>
                <ProgressBar
                  value={Math.min(
                    100,
                    Math.round(
                      ((profile?.bookReadThisYear ?? 0) / (profile?.yearlyBookGoal || 1)) * 100
                    )
                  )}
                />
              </View>
            ) : null}
            <View style={styles.weekRow}>
              {week.map((iso, index) => {
                const active = history?.dates?.includes(iso);
                return (
                  <View key={iso} style={styles.weekDay}>
                    <AppText variant="caption" color={colors.textMuted}>
                      {letters[index]}
                    </AppText>
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: active ? colors.progress : colors.border },
                      ]}
                    />
                  </View>
                );
              })}
            </View>
            {(profile?.genrePreferences ?? []).length > 0 ? (
              <View style={styles.block}>
                <AppText variant="caption" color={colors.textSecondary}>
                  {t('profile.genres')}
                </AppText>
                {profile?.genrePreferences?.slice(0, 3).map((genre) => (
                  <View key={genre.genre} style={styles.genreRowWrap}>
                    <View style={styles.genreRow}>
                      <AppText variant="caption">{genre.genre}</AppText>
                      <AppText variant="caption" color={colors.textMuted}>
                        {t('home.percent', { value: genre.percent ?? 0 })}
                      </AppText>
                    </View>
                    <ProgressBar value={genre.percent ?? 0} compact />
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {section === 'books' ? (
        <View style={styles.tightBlock}>
          <CoverGrid
            title={t('library.shelfCount', {
              label: t('profile.favorites'),
              count: favorites.length,
            })}
            books={favorites.map((book) => ({
              id: book.id,
              title: book.title,
              coverUrl: book.coverUrl,
            }))}
            width={slot}
          />
          <CoverGrid
            title={t('library.shelves.shopping')}
            books={shopping.map((book) => ({
              id: book.id,
              title: book.title,
              coverUrl: book.coverUrl,
            }))}
            width={slot}
          />
          {favorites.length === 0 && shopping.length === 0 ? (
            <AppText variant="caption" color={colors.textMuted}>
              {t('library.empty')}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {section === 'reviews' ? (
        <View style={styles.block}>
          <SectionHead
            title={t('profile.reviews')}
            onSeeAll={reviewList.length > 3 ? () => openList('/reviews/[username]') : undefined}
          />
          {reviewList.length === 0 ? (
            <AppText variant="caption" color={colors.textMuted}>
              {t('profile.reviewsEmpty')}
            </AppText>
          ) : (
            reviewList.slice(0, 3).map((review) => (
              <ReviewRow key={`${review.bookId}-${review.readDate}`} review={review} />
            ))
          )}
        </View>
      ) : null}

      {section === 'activity' ? (
        <View style={styles.block}>
          <SectionHead
            title={t('profile.history')}
            onSeeAll={historyList.length > 3 ? () => openList('/history/[username]') : undefined}
          />
          {historyList.length === 0 ? (
            <AppText variant="caption" color={colors.textMuted}>
              {t('library.empty')}
            </AppText>
          ) : (
            historyList.slice(0, 3).map((item) => (
              <HistoryRow key={`${item.bookId}-${item.readDate}`} item={item} />
            ))
          )}
          <SectionHead
            title={t('profile.activity')}
            onSeeAll={activityList.length > 3 ? () => openList('/activity/[username]') : undefined}
          />
          {activityList.slice(0, 3).map((item, index) => (
            <ActivitySentence
              key={`${item.bookId}-${item.status}-${index}`}
              item={item}
              compact
            />
          ))}
        </View>
      ) : null}

      <ProgressModal
        visible={!!progressBook}
        book={progressBook}
        onClose={() => setProgressBook(null)}
        onSaved={load}
      />
      <FeaturedBooksSheet
        visible={pickerOpen}
        selected={featured}
        onClose={() => setPickerOpen(false)}
        onSaved={(books) => {
          setFeatured(books);
          setProfile((current) => (current ? { ...current, featuredBooks: books } : current));
          setPickerOpen(false);
        }}
      />

      {quoteOpen ? (
        <View style={styles.block}>
          <Field
            label={t('profile.quote')}
            value={quote}
            onChangeText={setQuote}
            autoCapitalize="sentences"
          />
          <PrimaryButton
            label={t('common.save')}
            loading={busy}
            onPress={async () => {
              if (!quote.trim()) return;
              setBusy(true);
              try {
                await createShowcase({ type: 'QUOTE', quote: quote.trim() });
                setQuote('');
                setQuoteOpen(false);
                await load();
              } catch (e) {
                setError(extractApiErrorMessage(e, t('common.error')));
              } finally {
                setBusy(false);
              }
            }}
          />
          <SecondaryButton label={t('common.cancel')} onPress={() => setQuoteOpen(false)} />
        </View>
      ) : null}
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SectionHead({
  title,
  onSeeAll,
}: {
  title: string;
  onSeeAll?: () => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  return (
    <View style={styles.rowBetween}>
      <AppText variant="label" color={colors.textSecondary}>
        {title}
      </AppText>
      {onSeeAll ? (
        <Pressable onPress={onSeeAll}>
          <AppText variant="caption" color={colors.primary}>
            {t('profile.seeAll')}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

function ReviewRow({ review, lines = 2 }: { review: ProfileReview; lines?: number }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  return (
    <Pressable
      style={styles.readingRow}
      onPress={() => review.bookId && router.push(`/book/${review.bookId}`)}
    >
      <BookCover uri={review.coverUrl} width={40} height={60} />
      <View style={styles.readingMeta}>
        <AppText numberOfLines={1}>{review.title}</AppText>
        {(review.rating ?? 0) > 0 ? (
          <AppText variant="caption" color={colors.accent}>
            {t('discover.ratingValue', { rating: review.rating })}
          </AppText>
        ) : null}
        {review.comment ? (
          <AppText color={colors.textSecondary} numberOfLines={lines}>
            {review.comment}
          </AppText>
        ) : null}
        {formatDate(review.readDate) ? (
          <AppText variant="caption" color={colors.textMuted}>
            {formatDate(review.readDate)}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

function HistoryRow({ item }: { item: ProfileActivity }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  return (
    <Pressable
      style={styles.readingRow}
      onPress={() => item.bookId && router.push(`/book/${item.bookId}`)}
    >
      <BookCover uri={item.coverUrl} width={36} height={54} />
      <View style={styles.readingMeta}>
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
  );
}

function initials(value?: string): string {
  const parts = (value || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
  return letters || '?';
}

function Stat({ label, value }: { label: string; value: string }) {
  const colors = useThemeColors();
  return (
    <View style={styles.stat}>
      <AppText style={styles.statValue}>{value}</AppText>
      <AppText style={styles.statLabel} color={colors.textSecondary}>
        {label}
      </AppText>
    </View>
  );
}

function CoverGrid({
  title,
  books,
  width,
}: {
  title: string;
  books: { id: number; title?: string; coverUrl?: string | null }[];
  width: number;
}) {
  const router = useRouter();
  if (books.length === 0) return null;
  const height = Math.round(width * 1.5);
  return (
    <View style={styles.tightBlock}>
      <AppText style={styles.sectionLabel}>{title}</AppText>
      <View style={styles.coverGrid}>
        {books.map((book) => (
          <Pressable
            key={book.id}
            onPress={() => router.push(`/book/${book.id}`)}
            style={{ width }}
          >
            <BookCover uri={book.coverUrl} width={width} height={height} />
            <AppText numberOfLines={2} style={styles.coverTitle}>
              {book.title}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  padded: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.xs,
    gap: spacing.sm,
    paddingBottom: spacing.xl,
  },
  editButton: {
    minHeight: 36,
    paddingHorizontal: spacing.s12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    flexShrink: 0,
  },
  topBlock: {
    gap: spacing.sm,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  displayName: {
    fontFamily: 'Georgia',
    fontSize: 18,
    fontWeight: '600',
  },
  avatarInitials: {
    fontFamily: 'Georgia',
    fontSize: 14,
    fontWeight: '600',
  },
  sectionLabel: {
    fontFamily: 'Georgia',
    fontSize: 16,
    fontWeight: '600',
  },
  coverGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  coverTitle: {
    fontSize: 11,
    lineHeight: 13,
    marginTop: 2,
  },
  tightBlock: {
    gap: spacing.sm,
  },
  quote: {
    fontFamily: 'Georgia',
    fontStyle: 'italic',
    fontSize: 16,
    lineHeight: 22,
  },
  coverRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  coverShadow: {
    shadowColor: '#1A140C',
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  placeholder: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.s12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  identityMeta: {
    gap: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 32,
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  metric: {
    gap: spacing.xs,
  },
  metricSpacer: {
    flex: 1,
  },
  iconHit: {
    minHeight: 32,
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  nameText: {
    flexShrink: 1,
  },
  followCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.s12,
    gap: spacing.xs,
    minWidth: 92,
  },
  followStat: {
    gap: 1,
  },
  followDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 2,
  },
  readingRow: {
    flexDirection: 'row',
    gap: spacing.s12,
    alignItems: 'center',
  },
  readingMeta: {
    flex: 1,
    gap: spacing.xs,
  },
  editIcon: {
    width: 28,
    height: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 42,
    height: 42,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.xs,
  },
  stat: {
    alignItems: 'center',
    gap: 0,
    flex: 1,
  },
  statValue: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 18,
  },
  statLabel: {
    fontSize: 10,
    lineHeight: 13,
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
  block: {
    gap: spacing.s12,
  },
  readingPanel: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: spacing.s12,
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
  genreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  genreRowWrap: {
    gap: spacing.xs,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rail: {
    gap: spacing.sm,
  },
  railItem: {
    width: 72,
    gap: spacing.xs,
  },
});
