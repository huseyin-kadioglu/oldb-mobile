import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { extractApiErrorMessage } from '@/src/api/client';
import { AuthBrandHeader } from '@/src/components/AuthBrandHeader';
import { AppText, Field, PrimaryButton } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function ClaimUsernameScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signInWithSocial } = useAuth();
  const params = useLocalSearchParams<{
    provider?: string;
    registrationToken?: string;
    suggestedName?: string;
    email?: string;
  }>();

  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async () => {
    Keyboard.dismiss();
    if (!params.registrationToken) {
      setError(t('auth.sessionExpired'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const provider =
        params.provider === 'APPLE' || params.provider === 'GOOGLE'
          ? params.provider
          : 'GOOGLE';
      await signInWithSocial({
        provider,
        registrationToken: params.registrationToken,
        username: username.trim(),
      });
      router.replace('/(tabs)');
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
            paddingTop: Math.max(insets.top, spacing.lg),
            paddingBottom: Math.max(insets.bottom, spacing.lg),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <AuthBrandHeader compact />
        <AppText color={colors.textSecondary}>{t('auth.chooseUsernameHint')}</AppText>
        {params.email ? (
          <AppText variant="caption" color={colors.textMuted}>
            {params.email}
          </AppText>
        ) : null}
        <Field
          label={t('auth.username')}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          returnKeyType="go"
          onSubmitEditing={onSubmit}
          hint={t('auth.usernameHint')}
        />
        {error ? <AppText color={colors.danger}>{error}</AppText> : null}
        <PrimaryButton
          label={t('auth.continue')}
          onPress={onSubmit}
          loading={loading}
          disabled={username.trim().length < 3}
        />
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
});
