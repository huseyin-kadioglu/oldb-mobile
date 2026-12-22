/**
 * Typed port of flixly-fe APIService contracts used by the mobile MVP.
 * Staff/approval endpoints intentionally omitted.
 */

import { Platform } from 'react-native';

import { apiRequest } from '@/src/api/client';
import type {
  AccountSettings,
  AppNotification,
  AuthorDetail,
  BadgeProgress,
  BookComment,
  BookDto,
  BookSocial,
  DailyReadCheckin,
  DiscoverPage,
  FollowStats,
  BookStoreLink,
  HomeFeed,
  RankedShelf,
  EditorialShelf,
  LoginRequest,
  LoginResponse,
  FeaturedBook,
  GroupedActivityPage,
  ProfileShowcase,
  ProfileSummary,
  ReadCheckinHistory,
  SearchSuggestions,
  SignupRequest,
  SocialLoginRequest,
  UserActivityPayload,
  UserDiscovery,
  YearPage,
} from '@/src/domain/types';

export function localDateIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function withDate(path: string, date = localDateIso()): string {
  const join = path.includes('?') ? '&' : '?';
  return `${path}${join}date=${encodeURIComponent(date)}`;
}

export async function loginAccount(payload: LoginRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: payload,
  });
}

export type SignupResponse = {
  message?: string;
  status?: 'CREATED' | 'ACTIVATION_RESENT';
};

export async function createAccount(payload: SignupRequest): Promise<SignupResponse> {
  return apiRequest<SignupResponse>('/api/auth/signup', {
    method: 'POST',
    body: payload,
  });
}

export async function socialLogin(payload: SocialLoginRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/social', {
    method: 'POST',
    body: payload,
  });
}

export async function refreshAccount(refreshToken: string): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/refresh', {
    method: 'POST',
    body: { refreshToken },
  });
}

export async function logoutAccount(refreshToken?: string | null): Promise<void> {
  await apiRequest('/api/auth/logout', {
    method: 'POST',
    body: { refreshToken: refreshToken ?? undefined },
  });
}

export async function forgotPassword(email: string): Promise<{ message?: string }> {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
}

export async function resetPassword(payload: {
  token: string;
  newPassword: string;
}): Promise<{ message?: string }> {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: payload,
  });
}

export async function resendActivation(email: string): Promise<{ message?: string }> {
  return apiRequest('/api/auth/resend-activation', {
    method: 'POST',
    body: { email },
  });
}

export async function getAuthProviders(): Promise<{
  google?: boolean;
  apple?: boolean;
  appleCodeExchange?: boolean;
}> {
  return apiRequest<{ google?: boolean; apple?: boolean; appleCodeExchange?: boolean }>(
    '/api/auth/providers'
  );
}

export async function getProfileSummary(): Promise<ProfileSummary> {
  return apiRequest<ProfileSummary>(withDate('/profile/'), { auth: true });
}

export async function getProfileSummaryByUsername(
  username: string
): Promise<ProfileSummary> {
  return apiRequest<ProfileSummary>(
    withDate(`/profile/${encodeURIComponent(username)}`),
    { auth: true }
  );
}

export async function updateProfile(payload: {
  yearlyBookGoal?: number | null;
  bio?: string;
  location?: string;
}): Promise<ProfileSummary> {
  return apiRequest<ProfileSummary>('/profile/edit', {
    method: 'PUT',
    body: payload,
    auth: true,
  });
}

export async function uploadAvatar(file: {
  uri: string;
  name: string;
  type: string;
}): Promise<ProfileSummary> {
  const body = new FormData();
  if (Platform.OS === 'web') {
    const blob = await fetch(file.uri).then((res) => res.blob());
    const type = file.type || blob.type || 'image/jpeg';
    const payload =
      typeof File !== 'undefined'
        ? new File([blob], file.name, { type })
        : blob;
    body.append('file', payload, file.name);
  } else {
    body.append('file', {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as unknown as Blob);
  }
  return apiRequest<ProfileSummary>('/profile/avatar', {
    method: 'POST',
    body,
    auth: true,
  });
}

export async function getProfileBookList(
  username: string,
  listType: string
): Promise<BookDto[]> {
  return apiRequest<BookDto[]>(
    `/profile/${encodeURIComponent(username)}/list/${encodeURIComponent(listType)}`,
    { auth: true }
  );
}

export async function getDailyReadCheckin(
  date = localDateIso()
): Promise<DailyReadCheckin> {
  const params = new URLSearchParams({ date });
  return apiRequest<DailyReadCheckin>(`/profile/me/read-today?${params}`, {
    auth: true,
  });
}

export async function setDailyReadCheckin(
  checkedIn: boolean,
  date = localDateIso()
): Promise<DailyReadCheckin> {
  return apiRequest<DailyReadCheckin>('/profile/me/read-today', {
    method: 'PUT',
    body: { checkedIn, date },
    auth: true,
  });
}

export async function getHomeFeed(): Promise<HomeFeed> {
  return apiRequest<HomeFeed>('/home', { auth: true });
}

export async function getDiscoverCollections(): Promise<{ items?: EditorialShelf[] }> {
  return apiRequest('/discover/collections');
}

export async function getDiscoverCollection(id: number): Promise<EditorialShelf> {
  return apiRequest(`/discover/collections/${id}`);
}

export async function getBestsellerRanking(
  listType: 'WEEKLY' | 'MONTHLY'
): Promise<{ available: boolean; shelf: RankedShelf | null }> {
  return apiRequest(`/rankings/bestsellers/${listType}`);
}

export async function getMostReadRanking(
  period: 'week' | 'month' | 'year' | 'all'
): Promise<{ available: boolean; shelf: RankedShelf | null }> {
  return apiRequest(`/rankings/most-read?period=${period}`);
}

export async function getCommunityRanking(
  kind: string
): Promise<{ available: boolean; shelf: RankedShelf | null }> {
  return apiRequest(`/rankings/community/${kind}`);
}

export async function getBookStoreLinks(
  bookId: number
): Promise<{ links: BookStoreLink[]; affiliateDisclosure?: boolean }> {
  return apiRequest(`/books/${bookId}/store-links`);
}

export async function getReadCheckins(
  username: string,
  range = 'week',
  date = localDateIso()
): Promise<ReadCheckinHistory> {
  const params = new URLSearchParams({ range, date });
  return apiRequest<ReadCheckinHistory>(
    `/profile/${encodeURIComponent(username)}/read-checkins?${params}`
  );
}

export async function getDiscoverBooks(
  filters: Record<string, string | number | boolean | undefined> = {},
  options?: { signal?: AbortSignal }
): Promise<DiscoverPage> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    if (typeof value === 'boolean') {
      if (value) params.set(key, 'true');
      return;
    }
    params.set(key, String(value));
  });
  const qs = params.toString();
  return apiRequest<DiscoverPage>(`/books/discover${qs ? `?${qs}` : ''}`, {
    signal: options?.signal,
  });
}

export async function getSearchSuggestions(
  q: string,
  options?: { signal?: AbortSignal }
): Promise<SearchSuggestions> {
  const params = new URLSearchParams({ q });
  return apiRequest<SearchSuggestions>(`/search/suggestions?${params}`, {
    signal: options?.signal,
  });
}

export async function getRecentActivity(
  limit = 8
): Promise<{ username?: string; profileName?: string; bookTitle?: string; status?: string }[]> {
  return apiRequest(`/activity/recent?limit=${limit}`);
}

export async function getBadges(username: string): Promise<BadgeProgress[]> {
  return apiRequest<BadgeProgress[]>(
    `/gamification/badges/${encodeURIComponent(username)}`
  );
}

export async function recordLoginDay(
  date = localDateIso()
): Promise<{ loginStreak?: number }> {
  return apiRequest(withDate('/profile/me/login-day', date), {
    method: 'POST',
    auth: true,
  });
}

export async function clearFeaturedBadge(): Promise<void> {
  await apiRequest('/profile/featured-badge', { method: 'DELETE', auth: true });
}

export async function getFollowingActivity(page = 0, size = 20): Promise<GroupedActivityPage> {
  return apiRequest<GroupedActivityPage>(`/activity/following?page=${page}&size=${size}`, {
    auth: true,
  });
}

export async function setFeaturedBadge(badgeCode: string): Promise<unknown> {
  return apiRequest('/profile/featured-badge', {
    method: 'PUT',
    body: { badgeCode },
    auth: true,
  });
}

export async function getFollowStats(username: string): Promise<FollowStats> {
  return apiRequest<FollowStats>(
    `/activity/follow/${encodeURIComponent(username)}/stats`,
    { auth: true }
  );
}

export async function followUser(username: string): Promise<FollowStats> {
  return apiRequest<FollowStats>(`/activity/follow/${encodeURIComponent(username)}`, {
    method: 'POST',
    auth: true,
  });
}

export async function unfollowUser(username: string): Promise<FollowStats> {
  return apiRequest<FollowStats>(`/activity/follow/${encodeURIComponent(username)}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function searchUsers(query: string, limit = 20): Promise<UserDiscovery[]> {
  const params = new URLSearchParams({
    q: query.trim(),
    limit: String(limit),
  });
  return apiRequest<UserDiscovery[]>(`/users/search?${params}`, { auth: true });
}

export async function getSuggestedUsers(limit = 20): Promise<UserDiscovery[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  return apiRequest<UserDiscovery[]>(`/users/suggested?${params}`, { auth: true });
}

export async function getFollowers(username: string, limit = 40): Promise<UserDiscovery[]> {
  return apiRequest<UserDiscovery[]>(
    `/activity/follow/${encodeURIComponent(username)}/followers?limit=${limit}`,
    { auth: true }
  );
}

export async function getFollowing(username: string, limit = 40): Promise<UserDiscovery[]> {
  return apiRequest<UserDiscovery[]>(
    `/activity/follow/${encodeURIComponent(username)}/following?limit=${limit}`,
    { auth: true }
  );
}

export async function getBookReaders(
  bookId: number | string,
  limit = 40
): Promise<UserDiscovery[]> {
  return apiRequest<UserDiscovery[]>(`/books/${bookId}/readers?limit=${limit}`, {
    auth: true,
  });
}

export async function getReadBooks(query?: string): Promise<FeaturedBook[]> {
  const params = new URLSearchParams();
  if (query?.trim()) params.set('q', query.trim());
  const qs = params.toString();
  return apiRequest<FeaturedBook[]>(`/profile/me/read-books${qs ? `?${qs}` : ''}`, { auth: true });
}

export async function saveFeaturedBooks(bookIds: number[]): Promise<FeaturedBook[]> {
  return apiRequest<FeaturedBook[]>('/profile/me/featured', {
    method: 'PUT',
    body: { bookIds },
    auth: true,
  });
}

export async function createShowcase(payload: {
  type: string;
  title?: string;
  quote?: string;
  bookId?: number;
  bookIds?: number[];
}): Promise<ProfileShowcase> {
  return apiRequest<ProfileShowcase>('/profile/showcases', {
    method: 'POST',
    body: payload,
    auth: true,
  });
}

export async function deleteShowcase(id: number): Promise<void> {
  await apiRequest(`/profile/showcases/${id}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function getBookById(id: number | string): Promise<BookDto> {
  return apiRequest<BookDto>(`/books/${id}`, { auth: true });
}

export async function getBookSocial(bookId: number | string): Promise<BookSocial> {
  return apiRequest<BookSocial>(`/books/${bookId}/social`, { auth: true });
}

export async function getComments(
  targetType: string,
  targetId: number
): Promise<BookComment[]> {
  const params = new URLSearchParams({
    targetType,
    targetId: String(targetId),
  });
  return apiRequest<BookComment[]>(`/comments?${params}`, { auth: true });
}

export async function saveComment(payload: {
  targetType: string;
  targetId: number;
  body: string;
  spoiler: boolean;
}): Promise<BookComment> {
  return apiRequest<BookComment>('/comments', {
    method: 'POST',
    body: payload,
    auth: true,
  });
}

export async function deleteComment(id: number): Promise<void> {
  await apiRequest(`/comments/${id}`, { method: 'DELETE', auth: true });
}

export async function toggleCommentLike(id: number): Promise<BookComment> {
  return apiRequest<BookComment>(`/comments/${id}/like`, {
    method: 'POST',
    auth: true,
  });
}

export async function toggleShelfStatus(payload: {
  bookId: number;
  authorId?: number | null;
  actionType: string;
}): Promise<unknown> {
  return apiRequest('/userActivity/ghostMenu', {
    method: 'POST',
    body: payload,
    auth: true,
  });
}

export type ShoppingBulkOperation = 'TRANSFER_TO_LIBRARY' | 'REMOVE_FROM_SHOPPING';

export type ShoppingBulkResult = {
  operation: ShoppingBulkOperation | string;
  transferred?: number[];
  alreadyInLibrary?: number[];
  removedFromShopping?: number[];
  skipped?: number[];
  requested?: number;
  succeeded?: number;
};

export async function bulkShoppingAction(payload: {
  operation: ShoppingBulkOperation;
  bookIds: number[];
}): Promise<ShoppingBulkResult> {
  return apiRequest<ShoppingBulkResult>('/userActivity/shopping/bulk', {
    method: 'POST',
    body: payload,
    auth: true,
  });
}

export async function getBooksByPublishYear(year: number | string): Promise<YearPage> {
  return apiRequest<YearPage>(`/books/publishYear/${year}`);
}

export async function getAuthorById(id: number | string): Promise<AuthorDetail> {
  return apiRequest<AuthorDetail>(`/authors/${id}`, { auth: true });
}

export async function rateAuthor(authorId: number, rating: number): Promise<void> {
  await apiRequest(`/authors/${authorId}/rate`, {
    method: 'POST',
    body: { rating },
    auth: true,
  });
}

export async function createUserActivity(
  activityDto: UserActivityPayload
): Promise<unknown> {
  return apiRequest('/userActivity/', {
    method: 'POST',
    body: activityDto,
    auth: true,
  });
}

export async function getNotifications(limit = 30): Promise<AppNotification[]> {
  return apiRequest<AppNotification[]>(`/notifications?limit=${limit}`, { auth: true });
}

export async function getUnreadNotificationCount(): Promise<number> {
  const result = await apiRequest<{ count?: number }>('/notifications/unread-count', {
    auth: true,
  });
  return Number(result?.count ?? 0);
}

export async function markNotificationRead(id: number): Promise<void> {
  await apiRequest(`/notifications/${id}/read`, { method: 'POST', auth: true });
}

export async function markNotificationsRead(): Promise<void> {
  await apiRequest('/notifications/read', {
    method: 'POST',
    body: {},
    auth: true,
  });
}

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  await apiRequest('/profile/change-password', {
    method: 'PUT',
    body: payload,
    auth: true,
  });
}

export async function getAccountSettings(): Promise<AccountSettings> {
  return apiRequest<AccountSettings>('/profile/account', { auth: true });
}

export async function deleteAccount(payload: {
  confirmed: boolean;
  password?: string;
  idToken?: string;
  nonce?: string;
  authorizationCode?: string;
}): Promise<void> {
  await apiRequest('/profile/account', {
    method: 'DELETE',
    body: payload,
    auth: true,
  });
}

export async function createReport(payload: {
  targetType: 'COMMENT' | 'USER';
  targetId: number;
  reason: string;
  details?: string;
}): Promise<unknown> {
  return apiRequest('/reports', {
    method: 'POST',
    body: payload,
    auth: true,
  });
}

export async function getBlockedUsers(): Promise<
  Array<{
    userId: number;
    username: string;
    profileName?: string;
    avatarUrl?: string | null;
    blockedAt?: string;
  }>
> {
  return apiRequest('/blocks', { auth: true });
}

export async function getBlockStatus(username: string): Promise<{ blocked: boolean }> {
  return apiRequest(`/blocks/${encodeURIComponent(username)}`, { auth: true });
}

export async function blockUser(username: string): Promise<{ blocked: boolean }> {
  return apiRequest(`/blocks/${encodeURIComponent(username)}`, {
    method: 'POST',
    auth: true,
  });
}

export async function unblockUser(username: string): Promise<{ blocked: boolean }> {
  return apiRequest(`/blocks/${encodeURIComponent(username)}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function listEditorialShelves(): Promise<{ items?: EditorialShelf[] }> {
  return apiRequest('/admin/catalog/editorial-shelves', { auth: true });
}

export async function getEditorialShelf(id: number): Promise<EditorialShelf> {
  return apiRequest(`/admin/catalog/editorial-shelves/${id}`, { auth: true });
}

export async function createEditorialShelf(
  payload: Partial<EditorialShelf>
): Promise<EditorialShelf> {
  return apiRequest('/admin/catalog/editorial-shelves', {
    method: 'POST',
    body: payload,
    auth: true,
  });
}

export async function updateEditorialShelf(
  id: number,
  payload: Partial<EditorialShelf>
): Promise<EditorialShelf> {
  return apiRequest(`/admin/catalog/editorial-shelves/${id}`, {
    method: 'PUT',
    body: payload,
    auth: true,
  });
}

export async function replaceEditorialShelfItems(
  id: number,
  items: { bookId: number; position: number }[]
): Promise<EditorialShelf> {
  return apiRequest(`/admin/catalog/editorial-shelves/${id}/items`, {
    method: 'PUT',
    body: items,
    auth: true,
  });
}

export async function publishEditorialShelf(id: number): Promise<EditorialShelf> {
  return apiRequest(`/admin/catalog/editorial-shelves/${id}/publish`, {
    method: 'POST',
    auth: true,
  });
}

export async function unpublishEditorialShelf(id: number): Promise<EditorialShelf> {
  return apiRequest(`/admin/catalog/editorial-shelves/${id}/unpublish`, {
    method: 'POST',
    auth: true,
  });
}

export async function searchEditorialShelfBooks(
  q: string
): Promise<{ items?: { id: number; title?: string; authorName?: string | null; coverUrl?: string | null; isbn?: string | null }[] }> {
  const params = new URLSearchParams({ q });
  return apiRequest(`/admin/catalog/editorial-shelves/search-books?${params}`, { auth: true });
}

export async function getStoreLinkGaps(
  missing = 'ANY',
  limit = 50
): Promise<{ items?: Array<Record<string, unknown>> }> {
  const params = new URLSearchParams({ missing, limit: String(limit) });
  return apiRequest(`/admin/catalog/store-links/gaps?${params}`, { auth: true });
}

export async function listCatalogStoreLinks(
  bookId: number
): Promise<{ links?: BookStoreLink[] }> {
  return apiRequest(`/admin/catalog/books/${bookId}/store-links`, { auth: true });
}

export async function upsertCatalogStoreLink(
  bookId: number,
  payload: { storeCode: string; productUrl: string; isbn?: string | null; active?: boolean }
): Promise<BookStoreLink> {
  return apiRequest(`/admin/catalog/books/${bookId}/store-links`, {
    method: 'POST',
    body: payload,
    auth: true,
  });
}

export async function deleteCatalogStoreLink(linkId: number): Promise<void> {
  await apiRequest(`/admin/catalog/store-links/${linkId}`, {
    method: 'DELETE',
    auth: true,
  });
}
