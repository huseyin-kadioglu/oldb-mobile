export type LoginRequest = {
  email: string;
  password: string;
};

export type SignupRequest = {
  email: string;
  password: string;
  fullName: string;
  username: string;
};

export type LoginResponse = {
  token?: string;
  expiresIn?: number;
  refreshToken?: string;
  refreshExpiresIn?: number;
  username?: string;
  profileName?: string;
  role?: string;
  authProvider?: string | null;
  avatarUrl?: string | null;
  contributionPoint?: number | null;
  needsUsername?: boolean;
  registrationToken?: string | null;
  suggestedName?: string | null;
  email?: string | null;
};

export type AccountSettings = {
  email?: string;
  username?: string;
  fullName?: string;
  authProvider?: string;
  canChangePassword?: boolean;
  socialAccount?: boolean;
};

export type SocialLoginRequest = {
  provider: 'GOOGLE' | 'APPLE';
  idToken?: string;
  nonce?: string;
  authorizationCode?: string;
  fullName?: string;
  username?: string;
  registrationToken?: string;
};

export type ContinueReadingBook = {
  /** API field. Prefer `readingBookId`. */
  id?: number;
  bookId?: number;
  title?: string;
  authorName?: string;
  authorId?: number | null;
  coverUrl?: string | null;
  currentPage?: number | null;
  pageCount?: number | null;
  progressPercent?: number | null;
  updatedAt?: string | null;
  lastUpdated?: string | null;
};

export function readingBookId(book: ContinueReadingBook): number | null {
  const id = book.bookId ?? book.id;
  return id == null ? null : id;
}

export type FeaturedBook = {
  id: number;
  title?: string;
  authorName?: string | null;
  coverUrl?: string | null;
};

export type ProfileSummary = {
  userId?: number;
  profileName?: string;
  username?: string;
  email?: string;
  bio?: string | null;
  location?: string | null;
  avatarUrl?: string | null;
  readingStreak?: number | null;
  loginStreak?: number | null;
  yearlyBookGoal?: number | null;
  bookRead?: number | null;
  bookReadThisYear?: number | null;
  bookReadThisMonth?: number | null;
  totalPagesRead?: number | null;
  averageRating?: number | null;
  contributionPoint?: number | null;
  continueReading?: ContinueReadingBook[];
  favoriteBooks?: BookDto[];
  featuredBooks?: FeaturedBook[];
  libraryBooks?: BookDto[];
  readList?: BookDto[];
  readBooks?: BookDto[];
  shoppingBooks?: BookDto[];
  showcases?: ProfileShowcase[];
  showcaseLimit?: number;
  genrePreferences?: GenrePreference[];
  reviews?: ProfileReview[];
  recentActivity?: ProfileActivity[];
  challenges?: ProfileChallenge[];
  featuredBadge?: FeaturedBadge | null;
  earnedBadges?: BadgeProgress[];
  earnedBadgeCount?: number | null;
  role?: string;
};

export type ProfileShowcase = {
  id: number;
  type?: string;
  title?: string | null;
  description?: string | null;
  quote?: string | null;
  bookId?: number | null;
  bookTitle?: string | null;
  authorName?: string | null;
  coverUrl?: string | null;
  books?: {
    bookId?: number;
    title?: string;
    authorName?: string | null;
    coverUrl?: string | null;
  }[];
};

export type GenrePreference = {
  genre: string;
  count?: number;
  percent?: number;
};

export type ProfileReview = {
  bookId?: number;
  coverUrl?: string | null;
  title?: string;
  year?: number | null;
  authorName?: string | null;
  readDate?: string | null;
  comment?: string | null;
  rating?: number | null;
};

export type ProfileActivity = {
  bookId?: number;
  bookTitle?: string;
  coverUrl?: string | null;
  authorName?: string | null;
  readDate?: string | null;
  updateDate?: string | null;
  rating?: number | null;
  comment?: string | null;
  status?: string | null;
};

export type ProfileChallenge = {
  code?: string;
  title?: string;
  goal?: number;
  progress?: number;
  percent?: number;
};

export type FeaturedBadge = {
  code?: string;
  title?: string;
  description?: string | null;
  icon?: string | null;
};

export type BadgeProgress = {
  code: string;
  title?: string;
  description?: string | null;
  icon?: string | null;
  percent?: number;
  earned?: boolean;
  featured?: boolean;
};

export type GroupedActivity = {
  id: string;
  userId?: number;
  username?: string;
  avatarUrl?: string | null;
  type: 'LIKE' | 'LIBRARY' | 'STARTED' | 'FINISHED' | 'RATED' | 'COMMENTED' | string;
  occurredAt?: string;
  bookCount?: number;
  books?: FeaturedBook[];
};

export type GroupedActivityPage = {
  items?: GroupedActivity[];
  page?: number;
  size?: number;
  hasMore?: boolean;
  followingAnyone?: boolean;
};

export type FollowStats = {
  followerCount?: number;
  followingCount?: number;
  following?: boolean;
};

/** Public-safe user card — never includes email. */
export type UserDiscovery = {
  userId?: number;
  username?: string;
  profileName?: string;
  avatarUrl?: string | null;
  following?: boolean | null;
};

export type SearchSuggestions = {
  books?: {
    id: number;
    title?: string;
    authorName?: string | null;
    coverUrl?: string | null;
    averageRating?: number | null;
    ratingCount?: number | null;
  }[];
  authors?: {
    id: number;
    name?: string;
    imageUrl?: string | null;
    bookCount?: number;
    country?: string | null;
  }[];
};

export type AppNotification = {
  id: number;
  type?: string;
  actorId?: number | null;
  actorUsername?: string | null;
  actorAvatarUrl?: string | null;
  bookId?: number | null;
  bookTitle?: string | null;
  targetCommentId?: number | null;
  count?: number;
  linkPath?: string | null;
  read?: boolean;
  createdAt?: string | null;
};

export type BookDto = {
  id: number;
  title?: string;
  authorName?: string;
  authorId?: number;
  coverUrl?: string | null;
  pageCount?: number | null;
  publishYear?: number | null;
  publisher?: string | null;
  isbn?: string | null;
  description?: string | null;
  genres?: string[] | string | null;
  averageRating?: number | null;
  ratingCount?: number | null;
  publicationYear?: number | null;
  currentPage?: number | null;
  liked?: boolean;
  favourite?: boolean;
  favorite?: boolean;
  read?: boolean;
  isRead?: boolean;
  inReadList?: boolean;
  inLibrary?: boolean;
  inShopping?: boolean;
  dropped?: boolean;
  rating?: number | null;
};

export type DiscoverPage = {
  content?: BookDto[];
  page?: number;
  size?: number;
  totalElements?: number;
  totalPages?: number;
  last?: boolean;
};

export type DailyReadCheckin = {
  checkedIn?: boolean;
  checkedInToday?: boolean;
  streak?: number;
  readingStreak?: number;
  date?: string;
  today?: string;
};

export type ReadCheckinHistory = {
  range?: string;
  from?: string;
  to?: string;
  dates?: string[];
  readingStreak?: number;
  totalDays?: number;
};

export type CommunityBook = {
  id: number;
  title?: string;
  coverUrl?: string | null;
  authorId?: number | null;
  authorName?: string | null;
};

export type HomeFeed = {
  stoaPicks?: CommunityBook[];
  discussed?: CommunityBook[];
  popularReviews?: CommunityReview[];
  fromMostReadAuthor?: CommunityBook[];
  mostReadAuthorName?: string | null;
  mostReadAuthorId?: number | null;
  fromFavoriteGenres?: CommunityBook[];
  favoriteGenreLabel?: string | null;
  becauseYouRead?: CommunityBook[];
};

export type CommunityReview = {
  bookId?: number;
  title?: string;
  coverUrl?: string | null;
  username?: string | null;
  profileName?: string | null;
  comment?: string | null;
  rating?: number | null;
  likeCount?: number | null;
  spoiler?: boolean;
  readDate?: string | null;
};

export type BookComment = {
  id: number;
  userId?: number;
  username?: string;
  profileName?: string;
  avatarUrl?: string | null;
  body?: string;
  spoiler?: boolean;
  likeCount?: number;
  likedByMe?: boolean;
  rating?: number | null;
  createdAt?: string;
};

export type BookSocial = {
  authorOtherBooks?: BookDto[];
  readers?: UserDiscovery[];
  friendsReading?: UserDiscovery[];
};

export type YearPage = {
  books?: BookDto[];
  nobelPrizeWinner?: BookDto | null;
  author?: {
    id?: number;
    name?: string;
    portrait?: string | null;
    nobelYear?: number | null;
  } | null;
};

export type AuthorDetail = {
  id: number;
  name?: string;
  portrait?: string | null;
  birthYear?: number | null;
  deathYear?: number | null;
  description?: string | null;
  country?: string | null;
  books?: BookDto[];
  totalBookCount?: number;
  userReadCount?: number;
  userLibraryCount?: number;
  averageRating?: number;
  ratingCount?: number;
  userRating?: number;
  wonNobelPrize?: boolean;
  nobelYear?: number | null;
};

export type UserActivityPayload = {
  bookId: number;
  authorId?: number | null;
  status?: string;
  actionType?: string;
  rating?: number | null;
  startDate?: string | null;
  readDate?: string | null;
  comment?: string | null;
  currentPage?: number | null;
  libraryFormat?: 'PHYSICAL' | 'PDF' | null;
};

export type SessionUser = {
  token: string;
  refreshToken?: string;
  username: string;
  profileName?: string;
  role?: string;
  authProvider?: string;
  email?: string;
  avatarUrl?: string | null;
};
