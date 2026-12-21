import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function AdminHubScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <AppText color={colors.textSecondary}>{t('admin.hubHint')}</AppText>

      <View style={styles.section}>
        <AppText variant="label" color={colors.textMuted}>
          {t('admin.homeSection')}
        </AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          {t('admin.homeSectionHint')}
        </AppText>
        <Pressable
          onPress={() =>
            router.push({ pathname: '/admin/shelves', params: { placement: 'HOME' } })
          }
          style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <AppText>{t('admin.homeShelves')}</AppText>
        </Pressable>
      </View>

      <View style={styles.section}>
        <AppText variant="label" color={colors.textMuted}>
          {t('admin.discoverSection')}
        </AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          {t('admin.discoverSectionHint')}
        </AppText>
        <Pressable
          onPress={() =>
            router.push({ pathname: '/admin/shelves', params: { placement: 'DISCOVER' } })
          }
          style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <AppText>{t('admin.discoverShelves')}</AppText>
        </Pressable>
      </View>

      <Pressable
        onPress={() => router.push('/admin/store-links')}
        style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}
      >
        <AppText>{t('admin.storeLinks')}</AppText>
      </Pressable>

      <Pressable onPress={() => router.replace('/(tabs)')} style={styles.back}>
        <AppText color={colors.primary}>{t('admin.backToApp')}</AppText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.screen,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.sm,
  },
  row: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  back: {
    minHeight: 44,
    justifyContent: 'center',
  },
});
