import { useCallback, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  createShowcase,
  deleteShowcase,
  followUser,
  getFollowStats,
  getProfileSummary,
  getProfileSummaryByUsername,
  getReadCheckins,
  unfollowUser,
  updateProfile,
  uploadAvatar,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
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
  otherActivities,
  reviewsByDate,
} from '@/src/domain/profileLists';
import { readingProgressPercent } from '@/src/domain/statuses';
import { readingBookId, type ContinueReadingBook } from '@/src/domain/types';
import type {
  FollowStats,
  ProfileActivity,
  ProfileReview,
  ProfileSummary,
  ReadCheckinHistory,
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

function formatDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(localeTag(), { dateStyle: 'medium' }).format(date);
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
      const [stats, week] = await Promise.all([
        name ? getFollowStats(name).catch(() => null) : Promise.resolve(null),
        name ? getReadCheckins(name, 'week').catch(() => null) : Promise.resolve(null),
      ]);
      setFollow(stats);
      setHistory(week);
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
        <AppText variant="screenTitle">{t('profile.title')}</AppText>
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

  const name = profile?.profileName || profile?.username || username;
  const avatar = resolveMediaUrl(profile?.avatarUrl);
  const reading = (profile?.continueReading ?? []).filter(
    (book) => (book.currentPage ?? 0) > 0 && readingBookId(book) != null
  );
  const showcases = profile?.showcases ?? [];
  const week = weekDays(history);
  const reviewList = reviewsByDate(profile?.reviews ?? []);
  const historyList = finishedActivities(profile?.recentActivity ?? []);
  const activityList = otherActivities(profile?.recentActivity ?? []);
  const shopping = profile?.shoppingBooks ?? [];
  const listUser = profile?.username || user?.username || username;

  const openList = (screen: '/reviews/[username]' | '/history/[username]' | '/activity/[username]') => {
    if (!listUser) return;
    router.push({ pathname: screen, params: { username: listUser } });
  };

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
    >
      <View style={[styles.section, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
        <View style={styles.header}>
          <Pressable
            disabled={!own || !editing || busy}
            onPress={pickAvatar}
            style={[styles.avatar, { borderColor: colors.accent, backgroundColor: colors.surface }]}
          >
            {avatar ? (
              <Image source={{ uri: avatar }} style={styles.avatarImage} contentFit="cover" />
            ) : (
              <AppText variant="sectionTitle">{initials(name)}</AppText>
            )}
          </Pressable>
          <View style={styles.headerText}>
            <AppText variant="sectionTitle">{name}</AppText>
            {profile?.username ? (
              <AppText variant="caption" color={colors.textSecondary}>
                @{profile.username}
              </AppText>
            ) : null}
          </View>
          {own ? (
            <Pressable onPress={() => router.push('/settings')} hitSlop={8} style={styles.iconHit}>
              <FontAwesome name="cog" size={18} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
        {profile?.bio ? (
          <AppText color={colors.textSecondary}>{profile.bio}</AppText>
        ) : own ? (
          <AppText color={colors.textMuted}>{t('profile.noBio')}</AppText>
        ) : null}
        {profile?.location ? (
          <AppText variant="caption" color={colors.textSecondary}>
            {profile.location}
          </AppText>
        ) : null}
        <View style={styles.metricRow}>
          <Metric label={t('profile.followers')} value={formatCount(follow?.followerCount ?? 0)} />
          <Metric label={t('profile.following')} value={formatCount(follow?.followingCount ?? 0)} />
          <View style={styles.metricSpacer} />
          {own ? (
            <Pressable
              onPress={() => {
                setBio(profile?.bio ?? '');
                setLocation(profile?.location ?? '');
                setGoal(
                  profile?.yearlyBookGoal != null ? String(profile.yearlyBookGoal) : ''
                );
                setEditing(true);
              }}
              style={styles.iconHit}
            >
              <AppText variant="caption" color={colors.primary}>
                {t('profile.edit')}
              </AppText>
            </Pressable>
          ) : isAuthenticated ? (
            <Pressable onPress={toggleFollow} disabled={busy} style={styles.iconHit}>
              <AppText variant="caption" color={colors.primary}>
                {follow?.following ? t('profile.unfollow') : t('profile.follow')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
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

      {reading.length > 0 ? (
        <View style={[styles.section, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <AppText variant="label" color={colors.textSecondary}>
            {t('profile.reading')}
          </AppText>
          {reading.map((book) => {
            const id = readingBookId(book);
            const percent = readingProgressPercent(book.currentPage, book.pageCount);
            return (
              <Pressable
                key={String(id)}
                style={styles.readingRow}
                onPress={() => id != null && router.push(`/book/${id}`)}
              >
                <BookCover uri={book.coverUrl} width={40} height={60} />
                <View style={styles.readingMeta}>
                  <AppText numberOfLines={1}>{book.title}</AppText>
                  {percent != null ? <ProgressBar value={percent} compact /> : null}
                  {own ? (
                    <Pressable onPress={() => setProgressBook(book)}>
                      <AppText variant="caption" color={colors.primary}>
                        {t('home.updateProgress')}
                      </AppText>
                    </Pressable>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={[styles.section, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
        <View style={styles.rowBetween}>
          <AppText variant="label" color={colors.textSecondary}>
            {t('profile.showcases')}
          </AppText>
          {own ? (
            <Pressable onPress={() => setQuoteOpen(true)}>
              <AppText variant="caption" color={colors.primary}>
                {t('profile.addQuote')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        {showcases.length === 0 ? (
          <AppText variant="caption" color={colors.textMuted}>
            {t('library.empty')}
          </AppText>
        ) : (
          showcases.map((item) => (
            <View key={item.id} style={styles.block}>
              {item.title ? <AppText>{item.title}</AppText> : null}
              {item.quote ? (
                <AppText color={colors.textSecondary}>{item.quote}</AppText>
              ) : null}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                {(item.books ?? []).map((book) => (
                  <Pressable
                    key={book.bookId}
                    onPress={() => book.bookId && router.push(`/book/${book.bookId}`)}
                  >
                    <BookCover uri={book.coverUrl} width={56} height={84} />
                  </Pressable>
                ))}
                {item.coverUrl ? (
                  <BookCover uri={item.coverUrl} width={56} height={84} />
                ) : null}
              </ScrollView>
              {own && editing ? (
                <Pressable
                  onPress={async () => {
                    await deleteShowcase(item.id);
                    load();
                  }}
                >
                  <AppText variant="caption" color={colors.danger}>
                    {t('profile.remove')}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
        {own &&
        (profile?.favoriteBooks?.length ?? 0) > 0 &&
        !showcases.some((item) => item.type === 'FAVORITE_BOOKS') &&
        showcases.length < (profile?.showcaseLimit ?? 1) ? (
          <Pressable
            onPress={async () => {
              await createShowcase({
                type: 'FAVORITE_BOOKS',
                title: t('profile.favorites'),
                bookIds: (profile?.favoriteBooks ?? []).slice(0, 8).map((book) => book.id),
              });
              load();
            }}
          >
            <AppText variant="caption" color={colors.primary}>
              {t('profile.addFavoriteShowcase')}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      <Shelf
        title={t('profile.favorites')}
        books={(profile?.favoriteBooks ?? []).map((book) => ({
          id: book.id,
          title: book.title,
          coverUrl: book.coverUrl,
        }))}
      />

      {reviewList.length > 0 ? (
        <View style={[styles.section, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <SectionHead
            title={t('profile.reviews')}
            onSeeAll={reviewList.length > 3 ? () => openList('/reviews/[username]') : undefined}
          />
          {reviewList.slice(0, 3).map((review) => (
            <ReviewRow key={`${review.bookId}-${review.readDate}`} review={review} />
          ))}
        </View>
      ) : null}

      {shopping.length > 0 ? (
        <Shelf
          title={t('library.shelves.shopping')}
          books={shopping.map((book) => ({
            id: book.id,
            title: book.title,
            coverUrl: book.coverUrl,
          }))}
        />
      ) : null}

      <View style={[styles.section, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
      <View style={styles.stats}>
        <Stat label={t('profile.statsBooks')} value={formatCount(profile?.bookRead ?? 0)} />
        <Stat label={t('profile.thisYear')} value={formatCount(profile?.bookReadThisYear ?? 0)} />
        <Stat label={t('profile.pages')} value={formatCount(profile?.totalPagesRead ?? 0)} />
        <Stat label={t('profile.statsStreak')} value={formatCount(profile?.readingStreak ?? 0)} />
      </View>
      {week.length > 0 ? (
        <View style={styles.weekRow}>
          {week.map((iso) => (
            <View
              key={iso}
              style={[
                styles.dot,
                {
                  backgroundColor: history?.dates?.includes(iso)
                    ? colors.accent
                    : colors.border,
                },
              ]}
            />
          ))}
        </View>
      ) : null}

      {(profile?.yearlyBookGoal ?? 0) > 0 ? (
        <View style={styles.block}>
          <AppText variant="caption" color={colors.textSecondary}>
            {t('home.yearlyGoal', { year: new Date().getFullYear() })}
          </AppText>
          <AppText>
            {t('home.goalProgress', {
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

      {(profile?.genrePreferences ?? []).length > 0 ? (
        <View style={styles.block}>
          <AppText variant="label" color={colors.textSecondary}>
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

      {historyList.length > 0 ? (
        <View style={[styles.section, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <SectionHead
            title={t('profile.history')}
            onSeeAll={historyList.length > 3 ? () => openList('/history/[username]') : undefined}
          />
          {historyList.slice(0, 3).map((item) => (
            <HistoryRow key={`${item.bookId}-${item.readDate}`} item={item} />
          ))}
        </View>
      ) : null}

      {activityList.length > 0 ? (
        <View style={[styles.section, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
          <SectionHead
            title={t('profile.activity')}
            onSeeAll={activityList.length > 3 ? () => openList('/activity/[username]') : undefined}
          />
          {activityList.slice(0, 3).map((item, index) => (
            <ActivityRow key={`${item.bookId}-${item.status}-${index}`} item={item} />
          ))}
        </View>
      ) : null}

      <ProgressModal
        visible={!!progressBook}
        book={progressBook}
        onClose={() => setProgressBook(null)}
        onSaved={load}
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
      <BookCover uri={item.coverUrl} width={40} height={60} />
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

function ActivityRow({ item }: { item: ProfileActivity }) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  return (
    <Pressable
      style={styles.readingRow}
      onPress={() => item.bookId && router.push(`/book/${item.bookId}`)}
    >
      <BookCover uri={item.coverUrl} width={40} height={60} />
      <View style={styles.readingMeta}>
        <AppText numberOfLines={2}>
          {item.bookTitle}
          {item.status ? ` · ${t(`activity.${item.status}`, { defaultValue: item.status })}` : ''}
        </AppText>
        {formatDate(item.updateDate || item.readDate) ? (
          <AppText variant="caption" color={colors.textMuted}>
            {formatDate(item.updateDate || item.readDate)}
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

function weekDays(history: ReadCheckinHistory | null): string[] {
  if (!history?.from || !history?.to) return [];
  const start = parseIso(history.from);
  const end = parseIso(history.to);
  const days: string[] = [];
  for (let cursor = new Date(start); cursor <= end && days.length < 7; ) {
    days.push(toIso(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function Metric({ label, value }: { label: string; value: string }) {
  const colors = useThemeColors();
  return (
    <View style={styles.metric}>
      <AppText>{value}</AppText>
      <AppText variant="caption" color={colors.textSecondary}>
        {label}
      </AppText>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const colors = useThemeColors();
  return (
    <View style={styles.stat}>
      <AppText>{value}</AppText>
      <AppText variant="caption" color={colors.textSecondary}>
        {label}
      </AppText>
    </View>
  );
}

function Shelf({
  title,
  books,
}: {
  title: string;
  books: { id: number; title?: string; coverUrl?: string | null }[];
}) {
  const colors = useThemeColors();
  const router = useRouter();
  if (books.length === 0) return null;
  return (
    <View style={[styles.section, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
      <AppText variant="label" color={colors.textSecondary}>
        {title}
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {books.map((book) => (
          <Pressable key={book.id} onPress={() => router.push(`/book/${book.id}`)} style={styles.railItem}>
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
    padding: spacing.md,
    gap: spacing.lg,
    paddingBottom: spacing.xl,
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
    gap: spacing.s12,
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
    gap: spacing.xs,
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
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 72,
    height: 72,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  stat: {
    alignItems: 'flex-start',
    gap: 2,
  },
  weekRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  block: {
    gap: spacing.s12,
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
