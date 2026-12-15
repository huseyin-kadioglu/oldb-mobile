import { useEffect, useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getAccountSettings } from '@/src/api/apiService';
import { AppText } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function LoginMethodsScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const navigation = useNavigation();
  const { user } = useAuth();
  const [provider, setProvider] = useState(user?.authProvider ?? 'EMAIL');
  const [email, setEmail] = useState(user?.email ?? '');

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('settings.loginMethods') });
  }, [navigation, t]);

  useEffect(() => {
    getAccountSettings()
      .then((account) => {
        setProvider(account.authProvider ?? 'EMAIL');
        setEmail(account.email ?? '');
      })
      .catch(() => undefined);
  }, []);

  const label =
    provider === 'GOOGLE'
      ? t('settings.providerGoogle')
      : provider === 'APPLE'
        ? t('settings.providerApple')
        : t('settings.providerEmail');

  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <AppText color={colors.textSecondary}>{t('settings.loginMethodsHint')}</AppText>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <AppText>{label}</AppText>
        {email ? (
          <AppText variant="caption" color={colors.textMuted}>
            {email}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    padding: spacing.screen,
    gap: spacing.md,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: spacing.md,
    gap: spacing.xs,
  },
});
