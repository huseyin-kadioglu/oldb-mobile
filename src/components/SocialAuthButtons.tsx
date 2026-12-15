import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { palette, radii, spacing } from '@/src/theme';

function GoogleMark() {
  return (
    <View style={styles.googleMark}>
      <AppText style={styles.googleG}>G</AppText>
    </View>
  );
}

export function SocialAuthButtons({
  loadingProvider,
  showGoogle = true,
  showApple = true,
  onGoogle,
  onApple,
  onEmail,
}: {
  loadingProvider?: 'GOOGLE' | 'APPLE' | null;
  showGoogle?: boolean;
  showApple?: boolean;
  onGoogle: () => void;
  onApple: () => void;
  onEmail: () => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const busy = !!loadingProvider;

  return (
    <View style={styles.wrap}>
      {showGoogle ? (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onGoogle}
          style={({ pressed }) => [
            styles.googleButton,
            { opacity: pressed || busy ? 0.82 : 1 },
          ]}
        >
          {loadingProvider === 'GOOGLE' ? (
            <ActivityIndicator color={palette.darkBrown} />
          ) : (
            <>
              <GoogleMark />
              <AppText style={styles.googleLabel}>{t('auth.continueGoogle')}</AppText>
            </>
          )}
        </Pressable>
      ) : null}

      {showApple ? (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onApple}
          style={({ pressed }) => [
            styles.appleButton,
            {
              borderColor: colors.border,
              opacity: pressed || busy ? 0.82 : 1,
            },
          ]}
        >
          {loadingProvider === 'APPLE' ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <>
              <FontAwesome name="apple" size={18} color={colors.text} />
              <AppText style={{ ...styles.appleLabel, color: colors.text }}>
                {t('auth.continueApple')}
              </AppText>
            </>
          )}
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={onEmail}
        hitSlop={8}
        style={styles.emailHit}
      >
        <AppText style={{ ...styles.emailLabel, color: colors.text }}>
          {t('auth.continueEmail')}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  googleButton: {
    minHeight: 52,
    borderRadius: radii.md,
    backgroundColor: '#F3EBDD',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s12,
    paddingHorizontal: spacing.md,
  },
  googleMark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  googleG: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4285F4',
    lineHeight: 18,
  },
  googleLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: palette.darkBrown,
  },
  appleButton: {
    minHeight: 52,
    borderRadius: radii.md,
    backgroundColor: '#000000',
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s12,
    paddingHorizontal: spacing.md,
  },
  appleLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  emailHit: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
  },
  emailLabel: {
    fontSize: 15,
    textDecorationLine: 'underline',
  },
});
