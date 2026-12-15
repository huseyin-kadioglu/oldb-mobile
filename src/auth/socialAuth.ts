import { Alert, Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

export type SocialProvider = 'GOOGLE' | 'APPLE';

export type SocialAuthResult =
  | {
      status: 'success';
      provider: SocialProvider;
      idToken: string;
      nonce: string;
      authorizationCode?: string;
      fullName?: string;
    }
  | { status: 'cancelled' }
  | { status: 'unavailable'; reason: string };

const googleClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim() || '';
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || googleClientId;
const googleAndroidClientId =
  process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() || googleClientId;

function randomNonce(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function formatAppleFullName(
  name: AppleAuthentication.AppleAuthenticationFullName | null | undefined
): string | undefined {
  if (!name) return undefined;
  const parts = [name.givenName, name.middleName, name.familyName]
    .map((part) => part?.trim())
    .filter(Boolean);
  return parts.length ? parts.join(' ') : undefined;
}

export function isGoogleClientConfigured(): boolean {
  return googleClientId.length > 0;
}

/** Local capability — backend must also enable Apple via AUTH_APPLE_*. */
export function isAppleClientConfigured(): boolean {
  return Platform.OS === 'ios';
}

export function useGoogleAuthRequest() {
  return Google.useIdTokenAuthRequest({
    clientId: googleClientId || 'missing.apps.googleusercontent.com',
    iosClientId: googleIosClientId || undefined,
    androidClientId: googleAndroidClientId || undefined,
  });
}

export async function promptGoogleSignIn(
  promptAsync: (options?: { nonce?: string }) => Promise<{
    type: string;
    params?: Record<string, string>;
  }>
): Promise<SocialAuthResult> {
  if (!isGoogleClientConfigured()) {
    return {
      status: 'unavailable',
      reason:
        'Google Client ID tanımlı değil. EXPO_PUBLIC_GOOGLE_CLIENT_ID ve backend AUTH_GOOGLE_* gerekli. Development build gerekir (Expo Go sınırlı).',
    };
  }
  const nonce = randomNonce();
  const result = await promptAsync({ nonce });
  if (result.type === 'cancel' || result.type === 'dismiss') {
    return { status: 'cancelled' };
  }
  if (result.type !== 'success') {
    return { status: 'unavailable', reason: 'Google girişi tamamlanamadı.' };
  }
  const idToken = result.params?.id_token;
  if (!idToken) {
    return { status: 'unavailable', reason: 'Google kimlik jetonu alınamadı.' };
  }
  return { status: 'success', provider: 'GOOGLE', idToken, nonce };
}

export async function promptAppleSignIn(): Promise<SocialAuthResult> {
  if (Platform.OS !== 'ios') {
    return {
      status: 'unavailable',
      reason: 'Apple ile giriş yalnızca iOS cihazlarda kullanılabilir.',
    };
  }
  const available = await AppleAuthentication.isAvailableAsync();
  if (!available) {
    return {
      status: 'unavailable',
      reason:
        'Apple Sign In bu cihazda kullanılamıyor. Development build’de com.apple.developer.applesignin yetkisi gerekir.',
    };
  }
  const nonce = randomNonce();
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce,
    });
    if (!credential.identityToken) {
      return { status: 'unavailable', reason: 'Apple kimlik jetonu alınamadı.' };
    }
    return {
      status: 'success',
      provider: 'APPLE',
      idToken: credential.identityToken,
      nonce,
      authorizationCode: credential.authorizationCode ?? undefined,
      fullName: formatAppleFullName(credential.fullName),
    };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === 'ERR_REQUEST_CANCELED') {
      return { status: 'cancelled' };
    }
    return {
      status: 'unavailable',
      reason: 'Apple girişi tamamlanamadı.',
    };
  }
}

export function explainSocialUnavailable(provider: SocialProvider, reason: string) {
  Alert.alert(provider === 'GOOGLE' ? 'Google girişi' : 'Apple girişi', reason);
}
