import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

export const REPORT_REASONS = [
  'ABUSE',
  'SPAM',
  'INAPPROPRIATE',
  'UNMARKED_SPOILER',
  'OTHER',
] as const;

export type ReportReasonCode = (typeof REPORT_REASONS)[number];

type Props = {
  visible: boolean;
  title?: string;
  onClose: () => void;
  onSelectReason: (reason: ReportReasonCode) => void;
};

export function ReportActionSheet({ visible, title, onClose, onSelectReason }: Props) {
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
          <AppText style={styles.title}>{title || t('report.title')}</AppText>
          <AppText variant="caption" color={colors.textSecondary} style={styles.hint}>
            {t('report.hint')}
          </AppText>
          {REPORT_REASONS.map((reason) => (
            <Pressable
              key={reason}
              onPress={() => onSelectReason(reason)}
              style={({ pressed }) => [
                styles.row,
                { borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
              ]}
            >
              <AppText>{t(`report.reasons.${reason}`)}</AppText>
            </Pressable>
          ))}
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
    gap: spacing.s8,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: spacing.s8,
  },
  title: {
    fontFamily: 'Georgia',
    fontSize: 18,
    fontWeight: '600',
  },
  hint: {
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
