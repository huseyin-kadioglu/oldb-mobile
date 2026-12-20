import { useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { getAuthProviders, resendActivation } from '@/src/api/apiService';
import { ApiError, extractApiErrorMessage } from '@/src/api/client';
import {
  explainSocialUnavailable,
  isAppleClientConfigured,
  promptAppleSignIn,
  type SocialAuthResult,
} from '@/src/auth/socialAuth';
import { AuthBrandHeader } from '@/src/components/AuthBrandHeader';
import { SocialAuthButtons } from '@/src/components/SocialAuthButtons';
import { AppText, Field, PrimaryButton } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL || 'https://oldb.app/privacy';
const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL || 'https://oldb.app/terms';

function authErrorMessage(error: unknown, fallback: string, network: string): string {
  if (error instanceof TypeError) return network;
  if (error instanceof ApiError && error.status === 0) return network;
  return extractApiErrorMessage(error, fallback);
}

export default function LoginScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signIn, signInWithSocial } = useAuth();

  const [mode, setMode] = useState<'welcome' | 'email'>('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<'GOOGLE' | 'APPLE' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [inactive, setInactive] = useState(false);
  const [showApple, setShowApple] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const providers = await getAuthProviders();
        if (!mounted) return;
        setShowApple(!!providers.apple && isAppleClientConfigured());
      } catch {
        if (mounted) setShowApple(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const finishSocial = async (result: Extract<SocialAuthResult, { status: 'success' }>) => {
    const response = await signInWithSocial({
      provider: result.provider,
      idToken: result.idToken,
      nonce: result.nonce,
      authorizationCode: result.authorizationCode,
      fullName: result.fullName,
    });
    if (response.needsUsername && response.registrationToken) {
      router.push({
        pathname: '/(auth)/claim-username',
        params: {
          provider: result.provider,
          registrationToken: response.registrationToken,
          suggestedName: response.suggestedName ?? '',
          email: response.email ?? '',
        },
      });
      return;
    }
    router.replace('/(tabs)');
  };

  const onApple = async () => {
    setError(null);
    setInfo(null);
    setLoadingProvider('APPLE');
    try {
      const result = await promptAppleSignIn();
      if (result.status === 'cancelled') return;
      if (result.status === 'unavailable') {
        explainSocialUnavailable('APPLE', result.reason);
        return;
      }
      await finishSocial(result);
    } catch (e) {
      setError(authErrorMessage(e, t('common.error'), t('auth.networkError')));
    } finally {
      setLoadingProvider(null);
    }
  };

  const onEmailSubmit = async () => {
    Keyboard.dismiss();
    setLoading(true);
    setError(null);
    setInfo(null);
    setInactive(false);
    try {
      await signIn({ email: email.trim(), password });
      router.replace('/(tabs)');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'ACCOUNT_INACTIVE') {
        setInactive(true);
        setError(e.message || t('auth.inactiveAccount'));
      } else {
        setError(authErrorMessage(e, t('common.error'), t('auth.networkError')));
      }
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    setResendLoading(true);
    setInfo(null);
    try {
      const result = await resendActivation(email.trim());
      setInfo(result.message ?? t('auth.resendActivationSuccess'));
    } catch (e) {
      setError(authErrorMessage(e, t('common.error'), t('auth.networkError')));
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: Math.max(insets.top, spacing.lg),
            paddingBottom: Math.max(insets.bottom, spacing.lg),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <AuthBrandHeader compact={mode === 'email'} />

        <View style={styles.spacer} />

        {mode === 'welcome' ? (
          <View style={styles.bottom}>
            {error ? <AppText color={colors.danger}>{error}</AppText> : null}
            <SocialAuthButtons
              loadingProvider={loadingProvider}
              showGoogle={false}
              showApple={showApple}
              onGoogle={() => undefined}
              onApple={onApple}
              onEmail={() => {
                setError(null);
                setMode('email');
              }}
            />
          </View>
        ) : (
          <View style={styles.emailForm}>
            <Field
              label={t('auth.email')}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              returnKeyType="next"
              autoCapitalize="none"
            />
            <Field
              label={t('auth.password')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              returnKeyType="go"
              onSubmitEditing={onEmailSubmit}
              showPasswordLabel={t('auth.showPassword')}
              hidePasswordLabel={t('auth.hidePassword')}
            />
            {error ? <AppText color={colors.danger}>{error}</AppText> : null}
            {info ? <AppText color={colors.textSecondary}>{info}</AppText> : null}
            <PrimaryButton
              label={t('auth.login')}
              onPress={onEmailSubmit}
              loading={loading}
              disabled={!email || !password}
            />
            {inactive ? (
              <PrimaryButton
                label={t('auth.resendActivation')}
                onPress={onResend}
                loading={resendLoading}
                disabled={!email.trim()}
              />
            ) : null}
            <Link href="/(auth)/forgot-password" style={{ color: colors.primary, minHeight: 44 }}>
              {t('auth.forgotPassword')}
            </Link>
            <Link href="/(auth)/signup" style={{ color: colors.primary, minHeight: 44 }}>
              {t('auth.noAccount')}
            </Link>
            <Pressable
              onPress={() => {
                setError(null);
                setInfo(null);
                setInactive(false);
                setMode('welcome');
              }}
              hitSlop={8}
              style={styles.backHit}
            >
              <AppText color={colors.textSecondary}>{t('auth.backToOptions')}</AppText>
            </Pressable>
          </View>
        )}

        <View style={styles.legal}>
          <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={6}>
            <AppText variant="caption" color={colors.textMuted}>
              {t('auth.privacy')}
            </AppText>
          </Pressable>
          <AppText variant="caption" color={colors.textMuted}>
            ·
          </AppText>
          <Pressable onPress={() => Linking.openURL(TERMS_URL)} hitSlop={6}>
            <AppText variant="caption" color={colors.textMuted}>
              {t('auth.terms')}
            </AppText>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: spacing.screen,
    gap: spacing.md,
  },
  spacer: {
    flexGrow: 1,
    minHeight: spacing.xl,
  },
  bottom: {
    gap: spacing.sm,
  },
  emailForm: {
    gap: spacing.md,
  },
  backHit: {
    minHeight: 44,
    justifyContent: 'center',
  },
  legal: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
