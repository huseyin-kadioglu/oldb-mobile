import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { forgotPassword } from '@/src/api/apiService';
import { ApiError, extractApiErrorMessage } from '@/src/api/client';
import { AuthBrandHeader } from '@/src/components/AuthBrandHeader';
import { AppText, Field, PrimaryButton } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const onSubmit = async () => {
    Keyboard.dismiss();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const result = await forgotPassword(email.trim());
      const next = result.message ?? t('auth.forgotSuccess');
      const lower = next.toLowerCase();
      if (lower.includes('smtp') || lower.includes('gönderilemedi')) {
        setError(next);
      } else {
        setMessage(next);
      }
    } catch (e) {
      if (e instanceof TypeError || (e instanceof ApiError && e.status === 0)) {
        setError(t('auth.networkError'));
      } else {
        setError(extractApiErrorMessage(e, t('common.error')));
      }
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
        <AppText>{t('auth.forgotHeadline')}</AppText>
        <AppText color={colors.textSecondary}>{t('auth.forgotSubhead')}</AppText>
        <Field
          label={t('auth.email')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          returnKeyType="go"
          onSubmitEditing={onSubmit}
        />
        {error ? <AppText color={colors.danger}>{error}</AppText> : null}
        {message ? <AppText color={colors.textSecondary}>{message}</AppText> : null}
        <PrimaryButton
          label={t('auth.sendResetLink')}
          onPress={onSubmit}
          loading={loading}
          disabled={!email.trim()}
        />
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backHit}>
          <AppText color={colors.textSecondary}>{t('auth.backToLogin')}</AppText>
        </Pressable>
        <Link href="/(auth)/login" style={{ color: colors.primary, minHeight: 44 }}>
          {t('auth.hasAccount')}
        </Link>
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
  backHit: {
    minHeight: 44,
    justifyContent: 'center',
  },
});
