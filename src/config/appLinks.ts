export const PRIVACY_URL =
  process.env.EXPO_PUBLIC_PRIVACY_URL?.trim() || 'https://oldb.app/privacy';
export const TERMS_URL =
  process.env.EXPO_PUBLIC_TERMS_URL?.trim() || 'https://oldb.app/terms';
export const COMMUNITY_GUIDELINES_URL =
  process.env.EXPO_PUBLIC_COMMUNITY_GUIDELINES_URL?.trim() ||
  process.env.EXPO_PUBLIC_TERMS_URL?.trim() ||
  'https://oldb.app/community';
export const SUPPORT_EMAIL =
  process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || 'support@oldb.app';
export const SUPPORT_URL =
  process.env.EXPO_PUBLIC_SUPPORT_URL?.trim() || `mailto:${SUPPORT_EMAIL}`;
