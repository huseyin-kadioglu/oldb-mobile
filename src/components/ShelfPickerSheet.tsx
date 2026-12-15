import { Modal, Pressable, StyleSheet, useColorScheme, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { BlurView } from 'expo-blur';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/src/components/ui';
import type { LibraryShelfId } from '@/src/domain/statuses';
import { useReduceMotion } from '@/src/hooks/useReduceMotion';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

export type ShelfOption = {
  id: LibraryShelfId;
  icon: React.ComponentProps<typeof FontAwesome>['name'];
};

export const COLLECTION_SHELVES: ShelfOption[] = [
  { id: 'library', icon: 'book' },
  { id: 'shopping', icon: 'shopping-cart' },
  { id: 'favorites', icon: 'heart' },
];

export const READING_SHELVES: ShelfOption[] = [
  { id: 'reading', icon: 'bookmark' },
  { id: 'completed', icon: 'check' },
  { id: 'want', icon: 'bookmark-o' },
  { id: 'dropped', icon: 'times' },
];

type Props = {
  visible: boolean;
  selected: LibraryShelfId;
  counts: Partial<Record<LibraryShelfId, number>>;
  onSelect: (id: LibraryShelfId) => void;
  onClose: () => void;
};

function ShelfRow({
  option,
  count,
  selected,
  onPress,
}: {
  option: ShelfOption;
  count: number;
  selected: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { opacity: pressed ? 0.72 : 1, borderBottomColor: colors.border },
      ]}
    >
      <FontAwesome
        name={option.icon}
        size={15}
        color={selected ? colors.accent : colors.textSecondary}
        style={styles.rowIcon}
      />
      <AppText style={styles.rowLabel} color={selected ? colors.text : colors.text}>
        {t(`library.shelves.${option.id}`)}
      </AppText>
      <AppText variant="caption" color={colors.textSecondary}>
        {count}
      </AppText>
      {selected ? (
        <FontAwesome name="check" size={13} color={colors.accent} style={styles.check} />
      ) : (
        <View style={styles.checkSpacer} />
      )}
    </Pressable>
  );
}

export function ShelfPickerSheet({
  visible,
  selected,
  counts,
  onSelect,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <BlurView
          intensity={28}
          tint={scheme === 'dark' ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              paddingBottom: Math.max(insets.bottom, spacing.md),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <AppText variant="sectionTitle" style={styles.title}>
            {t('library.selectShelf')}
          </AppText>

          <AppText variant="label" color={colors.accent} style={styles.group}>
            {t('library.groups.collection')}
          </AppText>
          {COLLECTION_SHELVES.map((option) => (
            <ShelfRow
              key={option.id}
              option={option}
              count={counts[option.id] ?? 0}
              selected={selected === option.id}
              onPress={() => {
                onSelect(option.id);
                onClose();
              }}
            />
          ))}

          <AppText variant="label" color={colors.accent} style={styles.group}>
            {t('library.groups.reading')}
          </AppText>
          {READING_SHELVES.map((option) => (
            <ShelfRow
              key={option.id}
              option={option}
              count={counts[option.id] ?? 0}
              selected={selected === option.id}
              onPress={() => {
                onSelect(option.id);
                onClose();
              }}
            />
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 999,
    marginBottom: spacing.md,
  },
  title: {
    marginBottom: spacing.md,
  },
  group: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowIcon: {
    width: 18,
    textAlign: 'center',
  },
  rowLabel: {
    flex: 1,
  },
  check: {
    marginLeft: spacing.sm,
    width: 16,
  },
  checkSpacer: {
    width: 16,
    marginLeft: spacing.sm,
  },
});
