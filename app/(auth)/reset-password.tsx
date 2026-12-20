import { useMemo, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { resetPassword } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AuthBrandHeader } from '@/src/components/AuthBrandHeader';
import { AppText, Field, PrimaryButton } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ token?: string }>();
  const token = useMemo(() => {
    const raw = params.token;
    return Array.isArray(raw) ? raw[0] : raw;
  }, [params.token]);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const onSubmit = async () => {
    Keyboard.dismiss();
    if (!token) {
      setError(t('auth.resetInvalid'));
      return;
    }
    if (password.length < 8) {
      setError(t('auth.passwordTooShort'));
      return;
    }
    if (password !== confirm) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await resetPassword({ token, newPassword: password });
      setDone(true);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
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
        {done ? (
          <View style={styles.emailForm}>
            <AppText>{t('auth.resetSuccess')}</AppText>
            <PrimaryButton
              label={t('auth.login')}
              onPress={() => router.replace('/(auth)/login')}
            />
          </View>
        ) : (
          <View style={styles.emailForm}>
            <AppText>{t('auth.resetHeadline')}</AppText>
            {!token ? (
              <AppText color={colors.danger}>{t('auth.resetInvalid')}</AppText>
            ) : null}
            <Field
              label={t('auth.newPassword')}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              returnKeyType="next"
              hint={t('auth.passwordHint')}
              showPasswordLabel={t('auth.showPassword')}
              hidePasswordLabel={t('auth.hidePassword')}
            />
            <Field
              label={t('auth.confirmPassword')}
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              returnKeyType="go"
              onSubmitEditing={onSubmit}
              showPasswordLabel={t('auth.showPassword')}
              hidePasswordLabel={t('auth.hidePassword')}
            />
            {error ? <AppText color={colors.danger}>{error}</AppText> : null}
            <PrimaryButton
              label={t('auth.savePassword')}
              onPress={onSubmit}
              loading={loading}
              disabled={!token || !password || !confirm}
            />
            <Pressable onPress={() => router.replace('/(auth)/login')} hitSlop={8} style={styles.backHit}>
              <AppText color={colors.textSecondary}>{t('auth.backToLogin')}</AppText>
            </Pressable>
            <Link href="/(auth)/forgot-password" style={{ color: colors.primary, minHeight: 44 }}>
              {t('auth.forgotPassword')}
            </Link>
          </View>
        )}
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
  emailForm: {
    gap: spacing.md,
  },
  backHit: {
    minHeight: 44,
    justifyContent: 'center',
  },
});
