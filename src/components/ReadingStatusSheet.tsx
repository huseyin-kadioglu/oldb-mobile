import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/src/components/ui';
import { BookActivityStatus } from '@/src/domain/statuses';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

export type ReadingExclusiveStatus =
  | typeof BookActivityStatus.READLIST
  | typeof BookActivityStatus.READ
  | typeof BookActivityStatus.DROPPED
  | null;

type Props = {
  visible: boolean;
  onClose: () => void;
  busy?: boolean;
  error?: string | null;
  /** Exclusive reading: want / currently / read / dropped */
  exclusive: 'want' | 'reading' | 'read' | 'dropped' | null;
  inLibrary: boolean;
  inShopping: boolean;
  statusOnly?: boolean;
  onSelectExclusive: (
    kind: 'want' | 'reading' | 'read' | 'dropped'
  ) => void | Promise<void>;
  onClearExclusive: () => void | Promise<void>;
  onToggleLibrary: () => void | Promise<void>;
  onToggleShopping: () => void | Promise<void>;
};

function Row({
  label,
  selected,
  onPress,
  disabled,
  destructive,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
          borderColor: selected ? colors.accent : colors.border,
          backgroundColor: selected ? colors.surfaceElevated : 'transparent',
        },
      ]}
    >
      <AppText
        style={styles.rowLabel}
        color={destructive ? colors.danger : selected ? colors.accent : colors.text}
      >
        {label}
      </AppText>
      {selected ? <FontAwesome name="check" size={14} color={colors.accent} /> : null}
    </Pressable>
  );
}

export function ReadingStatusSheet({
  visible,
  onClose,
  busy,
  error,
  exclusive,
  inLibrary,
  inShopping,
  statusOnly,
  onSelectExclusive,
  onClearExclusive,
  onToggleLibrary,
  onToggleShopping,
}: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [localBusy, setLocalBusy] = useState(false);
  const locked = busy || localBusy;

  useEffect(() => {
    if (!visible) setLocalBusy(false);
  }, [visible]);

  const run = async (fn: () => void | Promise<void>) => {
    if (locked) return;
    setLocalBusy(true);
    try {
      await fn();
    } finally {
      setLocalBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('common.cancel')} />
      <View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.background,
            borderColor: colors.border,
            paddingBottom: Math.max(insets.bottom, spacing.md),
          },
        ]}
      >
        <View style={styles.handleWrap}>
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
        </View>
        <AppText variant="sectionTitle" style={styles.title}>
          {t('book.status')}
        </AppText>
        {error ? (
          <AppText color={colors.danger} style={styles.error}>
            {error}
          </AppText>
        ) : null}

        <AppText variant="caption" color={colors.textSecondary} style={styles.section}>
          {t('book.statusReadingGroup')}
        </AppText>
        <Row
          label={t('book.markWant')}
          selected={exclusive === 'want'}
          disabled={locked}
          onPress={() => run(() => onSelectExclusive('want'))}
        />
        <Row
          label={t('book.startReading')}
          selected={exclusive === 'reading'}
          disabled={locked}
          onPress={() => run(() => onSelectExclusive('reading'))}
        />
        <Row
          label={t('book.markRead')}
          selected={exclusive === 'read'}
          disabled={locked}
          onPress={() => run(() => onSelectExclusive('read'))}
        />
        <Row
          label={t('library.shelves.dropped')}
          selected={exclusive === 'dropped'}
          disabled={locked}
          onPress={() => run(() => onSelectExclusive('dropped'))}
        />
        {exclusive ? (
          <Row
            label={t('book.clearReadingStatus')}
            disabled={locked}
            destructive
            onPress={() => run(() => onClearExclusive())}
          />
        ) : null}

        {statusOnly ? null : (
          <>
            <AppText variant="caption" color={colors.textSecondary} style={styles.section}>
              {t('book.statusCollectionGroup')}
            </AppText>
            <Row
              label={t('library.shelves.library')}
              selected={inLibrary}
              disabled={locked}
              onPress={() => run(() => onToggleLibrary())}
            />
            <Row
              label={t('library.shelves.shopping')}
              selected={inShopping}
              disabled={locked}
              onPress={() => run(() => onToggleShopping())}
            />
          </>
        )}

        {locked ? (
          <View style={styles.busy}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  handleWrap: {
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  title: {
    marginBottom: spacing.sm,
  },
  section: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.xs,
  },
  rowLabel: {
    flex: 1,
  },
  error: {
    marginBottom: spacing.sm,
  },
  busy: {
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
});
