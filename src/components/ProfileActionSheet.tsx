import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

type Props = {
  visible: boolean;
  blocked?: boolean;
  onClose: () => void;
  onReport: () => void;
  onBlockToggle: () => void;
};

export function ProfileActionSheet({
  visible,
  blocked,
  onClose,
  onReport,
  onBlockToggle,
}: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <Pressable
            onPress={onReport}
            style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}
          >
            <AppText>{t('report.reportUser')}</AppText>
          </Pressable>
          <Pressable
            onPress={onBlockToggle}
            style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}
          >
            <AppText color={colors.danger}>
              {blocked ? t('block.unblock') : t('block.block')}
            </AppText>
          </Pressable>
          <Pressable onPress={onClose} style={styles.cancel}>
            <AppText color={colors.textSecondary}>{t('common.cancel')}</AppText>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xl,
    paddingTop: spacing.sm,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: spacing.s8,
  },
  row: {
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cancel: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
});
