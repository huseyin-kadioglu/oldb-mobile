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
  blockUser,
  createReport,
  followUser,
  getBlockStatus,
  getFollowStats,
  getProfileBookList,
  getProfileSummary,
  getProfileSummaryByUsername,
  unblockUser,
  unfollowUser,
  updateProfile,
  uploadAvatar,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import { ActivitySentence } from '@/src/components/ActivitySentence';
import { CurrentlyReadingCard } from '@/src/components/CurrentlyReadingCard';
import { FeaturedBooksSheet } from '@/src/components/FeaturedBooksSheet';
import { ProfileActionSheet } from '@/src/components/ProfileActionSheet';
import { ProgressModal } from '@/src/components/ProgressModal';
import { ReadingStatsCard } from '@/src/components/ReadingStatsCard';
import { ReportActionSheet, type ReportReasonCode } from '@/src/components/ReportActionSheet';
import {
  AppText,
  BookCover,
  Field,
  LoadingBlock,
  PrimaryButton,
  SecondaryButton,
} from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useDataRefresh } from '@/src/context/DataRefreshContext';
import {
  finishedActivities,
  reviewsByDate,
  activityFeed,
} from '@/src/domain/profileLists';
import {
  isCurrentlyReading,
  readingBookId,
  type BookDto,
  type ContinueReadingBook,
  type FeaturedBook,
} from '@/src/domain/types';
import type {
  FollowStats,
  ProfileActivity,
  ProfileReview,
  ProfileSummary,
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
  const { generation, invalidate } = useDataRefresh();
  const own = !username || username === user?.username;

  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [follow, setFollow] = useState<FollowStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [goal, setGoal] = useState('');
  const [busy, setBusy] = useState(false);
  const [progressBook, setProgressBook] = useState<ContinueReadingBook | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [shelfFavorites, setShelfFavorites] = useState<BookDto[] | null>(null);
  const [section, setSection] = useState<'overview' | 'books' | 'reviews' | 'activity'>('overview');
  const [featured, setFeatured] = useState<FeaturedBook[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);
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
      const [stats, favorites, blockState] = await Promise.all([
        name ? getFollowStats(name).catch(() => null) : Promise.resolve(null),
        name ? getProfileBookList(name, 'favorites').catch(() => null) : Promise.resolve(null),
        !own && name && isAuthenticated
          ? getBlockStatus(name).catch(() => ({ blocked: false }))
          : Promise.resolve({ blocked: false }),
      ]);
      setFollow(stats);
      setShelfFavorites(Array.isArray(favorites) ? uniqueBooks(favorites) : null);
      setBlocked(!!blockState?.blocked);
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
    }, [load, generation])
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
      if (next.avatarUrl && !next.pendingAvatarUrl) {
        await patchUser({ avatarUrl: next.avatarUrl });
      }
      if (next.pendingAvatarUrl) {
        setError(null);
      }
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
  const pendingAvatar = resolveMediaUrl(own ? profile?.pendingAvatarUrl : null);
  const reading = (profile?.continueReading ?? []).filter(
    (book) =>
      readingBookId(book) != null &&
      isCurrentlyReading({
        currentPage: book.currentPage,
        readingStartedAt: book.readingStartedAt,
      })
  );
  const favorites = shelfFavorites ?? uniqueBooks(profile?.favoriteBooks ?? []);
  const reviewList = reviewsByDate(profile?.reviews ?? []);
  const historyList = finishedActivities(profile?.recentActivity ?? []);
  const activityList = activityFeed(profile?.recentActivity ?? []);
  const shopping = profile?.shoppingBooks ?? [];
  const readBooks = uniqueBooks(profile?.readBooks ?? []);
  const libraryBooks = uniqueBooks(profile?.libraryBooks ?? []);
  const listUser = profile?.username || user?.username || username;
  const libraryCount = libraryBooks.length;

  const submitReport = async (reason: ReportReasonCode) => {
    setReportOpen(false);
    setMenuOpen(false);
    const reportedId = profile?.userId;
    if (reportedId == null) {
      setError(t('report.unavailable'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createReport({
        targetType: 'USER',
        targetId: reportedId,
        reason,
      });
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

  const toggleBlock = async () => {
    const name = profile?.username || username;
    if (!name) return;
    setMenuOpen(false);
    setBusy(true);
    setError(null);
    try {
      if (blocked) {
        await unblockUser(name);
        setBlocked(false);
      } else {
        await blockUser(name);
        setBlocked(true);
        setFollow((current) =>
          current
            ? {
                ...current,
                following: false,
                followerCount: Math.max(
                  0,
                  (current.followerCount ?? 0) - (current.following ? 1 : 0)
                ),
              }
            : current
        );
      }
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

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
            {own && pendingAvatar ? (
              <AppText variant="caption" color={colors.accent}>
                {t('book.avatarPending')}
              </AppText>
            ) : null}
            {showUsername ? (
              <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                @{usernameHandle}
              </AppText>
            ) : null}
            <View style={styles.followCounts}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (!listUser) return;
                  router.push({
                    pathname: '/connections/[username]',
                    params: { username: listUser, kind: 'followers' },
                  });
                }}
                hitSlop={6}
              >
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                  {formatCount(follow?.followerCount ?? 0)}{' '}
                  {t('profile.followers').toLocaleLowerCase()}
                </AppText>
              </Pressable>
              <AppText variant="caption" color={colors.textMuted}>
                ·
              </AppText>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (!listUser) return;
                  router.push({
                    pathname: '/connections/[username]',
                    params: { username: listUser, kind: 'following' },
                  });
                }}
                hitSlop={6}
              >
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                  {formatCount(follow?.followingCount ?? 0)}{' '}
                  {t('profile.following').toLocaleLowerCase()}
                </AppText>
              </Pressable>
            </View>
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
            <View style={styles.headerActions}>
              <Pressable
                onPress={toggleFollow}
                disabled={busy || blocked}
                style={[styles.editButton, { borderColor: colors.primary }]}
              >
                <AppText variant="caption" color={colors.primary}>
                  {follow?.following ? t('profile.followingState') : t('profile.follow')}
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => setMenuOpen(true)}
                accessibilityLabel={t('common.more')}
                style={[styles.editIcon, { borderColor: colors.border }]}
              >
                <FontAwesome name="ellipsis-v" size={14} color={colors.textSecondary} />
              </Pressable>
            </View>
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
        <ReadingStatsCard
          booksRead={profile?.bookRead ?? 0}
          booksThisYear={profile?.bookReadThisYear ?? 0}
          libraryCount={libraryCount}
          streakDays={profile?.readingStreak ?? 0}
          yearlyGoal={profile?.yearlyBookGoal}
        />
      </View>

      <View style={[styles.tabsWrap, { backgroundColor: colors.background }]}>
        <View style={[styles.tabs, { backgroundColor: colors.surface, borderColor: colors.border }]}>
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
                style={[
                  styles.tab,
                  active
                    ? { backgroundColor: colors.primary }
                    : null,
                ]}
              >
                <AppText
                  style={styles.tabLabel}
                  color={active ? colors.primaryContrast : colors.textSecondary}
                  numberOfLines={1}
                >
                  {label}
                </AppText>
              </Pressable>
            );
          })}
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

      {section === 'overview' ? (
        <View style={styles.overview}>
          {(own || featured.length > 0) ? (
            <View style={styles.shelfBlock}>
              <View style={styles.shelfHead}>
                <AppText style={styles.sectionLabel}>{t('profile.favoriteBooks')}</AppText>
                {own ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('profile.edit')}
                    onPress={() => setPickerOpen(true)}
                    hitSlop={8}
                    style={styles.iconHit}
                  >
                    <FontAwesome name="pencil" size={12} color={colors.textSecondary} />
                  </Pressable>
                ) : null}
              </View>
              {featured.length === 0 && own ? (
                <Pressable
                  onPress={() => setPickerOpen(true)}
                  style={[styles.featuredEmpty, { borderColor: colors.border }]}
                >
                  <AppText variant="caption" color={colors.textMuted}>
                    {t('profile.featuredEmpty')}
                  </AppText>
                </Pressable>
              ) : (
                <View style={styles.coverRow}>
                  {(own
                    ? Array.from({ length: 4 }, (_, index) => featured[index] ?? null)
                    : featured
                  ).map((book, index) =>
                    book ? (
                      <Pressable
                        key={book.id}
                        accessibilityRole="button"
                        accessibilityLabel={book.title}
                        onPress={() => router.push(`/book/${book.id}`)}
                        style={({ pressed }) => [
                          styles.featuredSlot,
                          { width: slot, opacity: pressed && !reduceMotion ? 0.88 : 1 },
                        ]}
                      >
                        <View style={styles.coverShadow}>
                          <BookCover uri={book.coverUrl} width={slot} height={slotHeight} />
                        </View>
                        <AppText numberOfLines={2} style={styles.coverTitle}>
                          {book.title}
                        </AppText>
                      </Pressable>
                    ) : (
                      <Pressable
                        key={`empty-${index}`}
                        accessibilityRole="button"
                        accessibilityLabel={t('profile.edit')}
                        onPress={() => setPickerOpen(true)}
                        style={[
                          styles.placeholder,
                          {
                            width: slot,
                            height: slotHeight,
                            borderColor: colors.border,
                            backgroundColor: colors.surface,
                          },
                        ]}
                      >
                        <AppText color={colors.textMuted}>+</AppText>
                      </Pressable>
                    )
                  )}
                </View>
              )}
            </View>
          ) : null}

          {reading.length > 0 ? (
            <View style={styles.shelfBlock}>
              <View style={styles.shelfHead}>
                <AppText style={styles.sectionLabel}>{t('profile.reading')}</AppText>
                <AppText variant="caption" color={colors.textMuted}>
                  {t('library.bookCount', { count: reading.length })}
                </AppText>
              </View>
              <View style={styles.readingList}>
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
            </View>
          ) : null}
        </View>
      ) : null}

      {section === 'books' ? (
        <View style={styles.shelves}>
          <ShelfGrid
            title={t('library.shelves.completed')}
            count={readBooks.length}
            books={readBooks}
            width={slot}
          />
          <ShelfGrid
            title={t('library.shelves.library')}
            count={libraryBooks.length}
            books={libraryBooks}
            width={slot}
          />
          <ShelfGrid
            title={t('library.shelves.favorites')}
            count={favorites.length}
            books={favorites}
            width={slot}
          />
          <ShelfGrid
            title={t('library.shelves.shopping')}
            count={shopping.length}
            books={shopping}
            width={slot}
          />
          {readBooks.length === 0 &&
          libraryBooks.length === 0 &&
          favorites.length === 0 &&
          shopping.length === 0 ? (
            <AppText variant="caption" color={colors.textMuted}>
              {t('profile.booksEmpty')}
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
        onSaved={async () => {
          await load();
          invalidate(['home', 'library', 'profile', 'book', 'author']);
        }}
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
      <ProfileActionSheet
        visible={menuOpen}
        blocked={blocked}
        onClose={() => setMenuOpen(false)}
        onReport={() => {
          setMenuOpen(false);
          setReportOpen(true);
        }}
        onBlockToggle={toggleBlock}
      />
      <ReportActionSheet
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        onSelectReason={submitReport}
      />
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

function ShelfGrid({
  title,
  count,
  books,
  width,
}: {
  title: string;
  count: number;
  books: { id: number; title?: string; coverUrl?: string | null }[];
  width: number;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  if (books.length === 0) return null;
  const height = Math.round(width * 1.5);
  const preview = books.slice(0, 8);
  return (
    <View style={styles.shelfBlock}>
      <View style={styles.shelfHead}>
        <AppText style={styles.sectionLabel}>{title}</AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {t('library.bookCount', { count })}
        </AppText>
      </View>
      <View style={styles.coverGrid}>
        {preview.map((book) => (
          <Pressable
            key={book.id}
            onPress={() => router.push(`/book/${book.id}`)}
            style={{ width }}
          >
            <View style={styles.coverShadow}>
              <BookCover uri={book.coverUrl} width={width} height={height} />
            </View>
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 0,
  },
  topBlock: {
    gap: spacing.sm,
  },
  tabsWrap: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  tabs: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: 2,
    gap: 2,
  },
  tab: {
    flex: 1,
    minHeight: 30,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 12,
    lineHeight: 14,
    fontWeight: '600',
  },
  displayName: {
    fontFamily: 'Georgia',
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: 0.15,
  },
  avatarInitials: {
    fontFamily: 'Georgia',
    fontSize: 14,
    fontWeight: '600',
  },
  sectionLabel: {
    fontFamily: 'Georgia',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  overview: {
    gap: spacing.lg,
    paddingTop: spacing.xs,
  },
  shelves: {
    gap: spacing.lg,
    paddingTop: spacing.xs,
  },
  shelfBlock: {
    gap: spacing.sm,
  },
  shelfHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  featuredSlot: {
    gap: 4,
  },
  featuredEmpty: {
    minHeight: 72,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  readingList: {
    gap: spacing.sm,
  },
  coverGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  coverTitle: {
    fontSize: 11,
    lineHeight: 14,
    marginTop: 4,
  },
  tightBlock: {
    gap: spacing.sm,
  },
  coverRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  coverShadow: {
    shadowColor: '#1A140C',
    shadowOpacity: 0.18,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  placeholder: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.cover,
    alignItems: 'center',
    justifyContent: 'center',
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
  iconHit: {
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  headerText: {
    flex: 1,
    gap: 1,
  },
  followCounts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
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
  block: {
    gap: spacing.s12,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
