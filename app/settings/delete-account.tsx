import { useEffect, useLayoutEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { deleteAccount, getAccountSettings } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import {
  explainSocialUnavailable,
  promptAppleSignIn,
  promptGoogleSignIn,
  useGoogleAuthRequest,
} from '@/src/auth/socialAuth';
import { AppText, Field, PrimaryButton, SecondaryButton } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function DeleteAccountScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const navigation = useNavigation();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [, , promptAsync] = useGoogleAuthRequest();

  const [provider, setProvider] = useState((user?.authProvider ?? 'EMAIL').toUpperCase());
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('settings.deleteAccount') });
  }, [navigation, t]);

  useEffect(() => {
    getAccountSettings()
      .then((account) => setProvider((account.authProvider ?? 'EMAIL').toUpperCase()))
      .catch(() => undefined);
  }, []);

  const finishDeletion = async (payload: {
    password?: string;
    idToken?: string;
    nonce?: string;
    authorizationCode?: string;
  }) => {
    setLoading(true);
    setError(null);
    try {
      await deleteAccount({ confirmed: true, ...payload });
      await signOut();
      router.replace('/(auth)/login');
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
    }
  };

  const onConfirm = async () => {
    if (provider === 'GOOGLE' || provider === 'APPLE') {
      try {
        const result =
          provider === 'GOOGLE'
            ? await promptGoogleSignIn(promptAsync as never)
            : await promptAppleSignIn();
        if (result.status === 'cancelled') return;
        if (result.status === 'unavailable') {
          explainSocialUnavailable(provider, result.reason);
          return;
        }
        await finishDeletion({
          idToken: result.idToken,
          nonce: result.nonce,
          authorizationCode: result.authorizationCode,
        });
      } catch (e) {
        setError(extractApiErrorMessage(e, t('common.error')));
      }
      return;
    }
    if (!password) {
      setError(t('settings.deleteNeedPassword'));
      return;
    }
    await finishDeletion({ password });
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <AppText>{t('settings.deleteHeadline')}</AppText>
        <AppText color={colors.textSecondary}>{t('settings.deleteBody')}</AppText>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppText variant="caption" color={colors.textMuted}>
            {t('settings.deleteBullets')}
          </AppText>
        </View>

        {provider === 'EMAIL' || !provider ? (
          <Field
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
        ) : (
          <AppText color={colors.textSecondary}>
            {provider === 'APPLE'
              ? t('settings.deleteReauthApple')
              : t('settings.deleteReauthGoogle')}
          </AppText>
        )}

        {error ? <AppText color={colors.danger}>{error}</AppText> : null}

        <PrimaryButton
          label={t('settings.deleteConfirm')}
          onPress={onConfirm}
          loading={loading}
        />
        <SecondaryButton label={t('common.cancel')} onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    padding: spacing.screen,
    gap: spacing.md,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: spacing.md,
  },
});
