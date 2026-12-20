import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function AdminHubScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();

  const rows = [
    { label: t('admin.shelves'), href: '/admin/shelves' as const },
    { label: t('admin.storeLinks'), href: '/admin/store-links' as const },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <AppText color={colors.textSecondary}>{t('admin.hubHint')}</AppText>
      {rows.map((row) => (
        <Pressable
          key={row.href}
          onPress={() => router.push(row.href)}
          style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <AppText>{row.label}</AppText>
        </Pressable>
      ))}
      <Pressable onPress={() => router.replace('/(tabs)')} style={styles.back}>
        <AppText color={colors.primary}>{t('admin.backToApp')}</AppText>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.screen,
    gap: spacing.md,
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
