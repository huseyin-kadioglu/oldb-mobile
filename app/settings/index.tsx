import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { API_BASE_URL } from '@/src/api/config';
import { AppText, SecondaryButton } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';
import { spacing } from '@/src/theme';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const { signOut } = useAuth();
  const navigation = useNavigation();
  const language = i18n.language?.startsWith('en') ? 'en' : 'tr';

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('settings.title') });
  }, [navigation, t]);

  return (
    <View style={[styles.padded, { backgroundColor: colors.background }]}>
      <AppText color={colors.textSecondary}>{t('settings.apiHint')}</AppText>
      <AppText variant="caption" color={colors.textMuted}>
        {API_BASE_URL}
      </AppText>
      <AppText variant="label" color={colors.textSecondary}>
        {t('settings.language')}
      </AppText>
      <SecondaryButton
        label={t('settings.turkish')}
        selected={language === 'tr'}
        onPress={() => i18n.changeLanguage('tr')}
      />
      <SecondaryButton
        label={t('settings.english')}
        selected={language === 'en'}
        onPress={() => i18n.changeLanguage('en')}
      />
      <SecondaryButton
        label={t('auth.logout')}
        onPress={() => {
          signOut();
          router.replace('/(tabs)');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  padded: {
    flex: 1,
    padding: spacing.screen,
    gap: spacing.s12,
  },
});
