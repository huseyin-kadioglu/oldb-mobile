import { useLayoutEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { changePassword } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, Field, PrimaryButton } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function ChangePasswordScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const navigation = useNavigation();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('settings.changePassword') });
  }, [navigation, t]);

  const onSubmit = async () => {
    if (newPassword.length < 8) {
      setError(t('auth.passwordTooShort'));
      return;
    }
    if (newPassword !== confirm) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await changePassword({ currentPassword, newPassword });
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
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        {done ? (
          <>
            <AppText>{t('settings.passwordChanged')}</AppText>
            <PrimaryButton label={t('common.done')} onPress={() => router.back()} />
          </>
        ) : (
          <>
            <Field
              label={t('settings.currentPassword')}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
            />
            <Field
              label={t('auth.newPassword')}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
            />
            <Field
              label={t('auth.confirmPassword')}
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
            />
            {error ? <AppText color={colors.danger}>{error}</AppText> : null}
            <PrimaryButton
              label={t('settings.savePassword')}
              onPress={onSubmit}
              loading={loading}
              disabled={!currentPassword || !newPassword || !confirm}
            />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    padding: spacing.screen,
    gap: spacing.md,
  },
});
