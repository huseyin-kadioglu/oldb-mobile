import { useState } from 'react';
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

import { resendActivation } from '@/src/api/apiService';
import { ApiError, extractApiErrorMessage } from '@/src/api/client';
import { AuthBrandHeader } from '@/src/components/AuthBrandHeader';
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

function mailLooksFailed(message: string | undefined): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return lower.includes('gönderilemedi') || lower.includes('smtp') || lower.includes('could not');
}

export default function SignupScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signUp } = useAuth();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [mailFailed, setMailFailed] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const onSubmit = async () => {
    Keyboard.dismiss();
    if (password.length < 8) {
      setError(t('auth.passwordTooShort'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await signUp({
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
      });
      const message = result.message ?? t('auth.signupSuccess');
      setResultMessage(message);
      setMailFailed(mailLooksFailed(message));
      setSuccess(true);
    } catch (e) {
      setError(authErrorMessage(e, t('common.error'), t('auth.networkError')));
    } finally {
      setLoading(false);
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
            paddingTop: Math.max(insets.top, spacing.md),
            paddingBottom: Math.max(insets.bottom, spacing.lg),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <AuthBrandHeader compact />
        {success ? (
          <>
            <AppText color={mailFailed ? colors.danger : colors.text}>
              {resultMessage ?? t('auth.signupSuccess')}
            </AppText>
            {info ? <AppText color={colors.textSecondary}>{info}</AppText> : null}
            {error ? <AppText color={colors.danger}>{error}</AppText> : null}
            <PrimaryButton
              label={t('auth.resendActivation')}
              loading={resendLoading}
              onPress={async () => {
                setResendLoading(true);
                setError(null);
                setInfo(null);
                try {
                  const result = await resendActivation(email.trim());
                  const message = result.message ?? t('auth.resendActivationSuccess');
                  if (mailLooksFailed(message)) {
                    setError(message);
                  } else {
                    setInfo(message);
                  }
                } catch (e) {
                  setError(authErrorMessage(e, t('common.error'), t('auth.networkError')));
                } finally {
                  setResendLoading(false);
                }
              }}
            />
            <PrimaryButton
              label={t('auth.login')}
              onPress={() => router.replace('/(auth)/login')}
            />
          </>
        ) : (
          <>
            <Field
              label={t('auth.fullName')}
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
            />
            <Field
              label={t('auth.username')}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              hint={t('auth.usernameHint')}
            />
            <Field
              label={t('auth.email')}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Field
              label={t('auth.password')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              returnKeyType="go"
              onSubmitEditing={onSubmit}
              hint={t('auth.passwordHint')}
              showPasswordLabel={t('auth.showPassword')}
              hidePasswordLabel={t('auth.hidePassword')}
            />
            {error ? <AppText color={colors.danger}>{error}</AppText> : null}
            <PrimaryButton
              label={t('auth.signup')}
              onPress={onSubmit}
              loading={loading}
              disabled={!fullName || !username || !email || !password}
            />
            <Link
              href="/(auth)/login"
              style={{ color: colors.primary, minHeight: 44, textAlignVertical: 'center' }}
            >
              {t('auth.hasAccount')}
            </Link>
          </>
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
  legal: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 'auto' as unknown as number,
    paddingTop: spacing.lg,
  },
});
