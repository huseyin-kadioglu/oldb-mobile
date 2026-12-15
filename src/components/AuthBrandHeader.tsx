import { StyleSheet, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { fonts, spacing } from '@/src/theme';

export function AuthBrandHeader({ compact }: { compact?: boolean }) {
  const { t } = useTranslation();
  const colors = useThemeColors();

  return (
    <View style={[styles.wrap, compact ? styles.compact : null]}>
      <View style={styles.logoRow}>
        <FontAwesome name="book" size={16} color={colors.accent} />
        <AppText style={{ ...styles.logo, color: colors.text }}>{t('brand.name')}</AppText>
      </View>
      <AppText style={{ ...styles.headline, color: colors.text }}>
        {t('auth.headline')}
      </AppText>
      <View style={[styles.rule, { backgroundColor: colors.accent }]} />
      <AppText style={{ ...styles.subhead, color: colors.textSecondary }}>
        {t('auth.subhead')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  compact: {
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logo: {
    fontFamily: fonts.display,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  headline: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  rule: {
    width: 44,
    height: 2,
    borderRadius: 999,
  },
  subhead: {
    fontFamily: fonts.display,
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '400',
  },
});
