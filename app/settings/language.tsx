import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText, SecondaryButton } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n, { setAppLanguage } from '@/src/i18n';
import { spacing } from '@/src/theme';

export default function LanguageSettingsScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const navigation = useNavigation();
  const language = i18n.language?.startsWith('en') ? 'en' : 'tr';

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('settings.language') });
  }, [navigation, t]);

  return (
    <View style={[styles.wrap, { backgroundColor: colors.background }]}>
      <AppText color={colors.textSecondary}>{t('settings.languageHint')}</AppText>
      <SecondaryButton
        label={t('settings.turkish')}
        selected={language === 'tr'}
        onPress={() => {
          void setAppLanguage('tr');
        }}
      />
      <SecondaryButton
        label={t('settings.english')}
        selected={language === 'en'}
        onPress={() => {
          void setAppLanguage('en');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    padding: spacing.screen,
    gap: spacing.s12,
  },
});
