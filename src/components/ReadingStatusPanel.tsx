import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useTranslation } from 'react-i18next';

import { ReadingStatusSheet } from '@/src/components/ReadingStatusSheet';
import { AppText, ProgressBar } from '@/src/components/ui';
import { readingProgressPercent } from '@/src/domain/statuses';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

type Exclusive = 'want' | 'reading' | 'read' | 'dropped' | null;

type Props = {
  exclusive: Exclusive;
  inLibrary: boolean;
  inShopping: boolean;
  liked: boolean;
  busy?: boolean;
  error?: string | null;
  currentPage?: number | null;
  pageCount?: number | null;
  onSelectExclusive: (kind: 'want' | 'reading' | 'read' | 'dropped') => void | Promise<void>;
  onClearExclusive: () => void | Promise<void>;
  onToggleLibrary: () => void | Promise<void>;
  onToggleShopping: () => void | Promise<void>;
  onToggleLike: () => void | Promise<void>;
  onUpdateProgress?: () => void;
};

function Action({
  icon,
  label,
  selected,
  disabled,
  chevron,
  onPress,
}: {
  icon: React.ComponentProps<typeof FontAwesome>['name'];
  label: string;
  selected?: boolean;
  disabled?: boolean;
  chevron?: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const color = selected ? colors.accent : colors.textMuted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, { opacity: disabled ? 0.55 : pressed ? 0.75 : 1 }]}
    >
      <FontAwesome name={icon} size={20} color={color} />
      <View style={styles.actionLabel}>
        <AppText variant="caption" color={color} numberOfLines={1} style={styles.actionText}>
          {label}
        </AppText>
        {chevron ? <FontAwesome name="chevron-down" size={9} color={color} /> : null}
      </View>
    </Pressable>
  );
}

export function ReadingStatusPanel({
  exclusive,
  inLibrary,
  inShopping,
  liked,
  busy,
  error,
  currentPage,
  pageCount,
  onSelectExclusive,
  onClearExclusive,
  onToggleLibrary,
  onToggleShopping,
  onToggleLike,
  onUpdateProgress,
}: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [sheetOpen, setSheetOpen] = useState(false);
  const percent = readingProgressPercent(currentPage, pageCount);
  const statusLabel =
    exclusive === 'reading'
      ? t('book.readingAction')
      : exclusive === 'want'
        ? t('book.markWant')
        : exclusive === 'read'
          ? t('book.markRead')
          : exclusive === 'dropped'
            ? t('book.markDropped')
            : t('book.readingAction');

  return (
    <View style={styles.wrap}>
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}
      <View style={[styles.row, { borderColor: colors.border }]}>
        <Action
          icon="book"
          label={statusLabel}
          selected={!!exclusive}
          disabled={busy}
          chevron
          onPress={() => setSheetOpen(true)}
        />
        <Action
          icon="university"
          label={t('book.libraryAction')}
          selected={inLibrary}
          disabled={busy}
          onPress={() => {
            void onToggleLibrary();
          }}
        />
        <Action
          icon="shopping-bag"
          label={t('book.shoppingAction')}
          selected={inShopping}
          disabled={busy}
          onPress={() => {
            void onToggleShopping();
          }}
        />
        <Action
          icon={liked ? 'heart' : 'heart-o'}
          label={t('book.likeAction')}
          selected={liked}
          disabled={busy}
          onPress={() => {
            void onToggleLike();
          }}
        />
      </View>
      {exclusive === 'reading' ? (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onUpdateProgress}
          style={styles.progress}
        >
          <View style={styles.progressMeta}>
            <AppText variant="caption" color={colors.textSecondary}>
              {currentPage != null && pageCount != null
                ? t('home.pageOf', { current: currentPage, total: pageCount })
                : t('book.updateProgress')}
            </AppText>
            {percent != null ? (
              <AppText variant="caption" color={colors.textSecondary}>
                {t('home.percent', { value: percent })}
              </AppText>
            ) : null}
          </View>
          <ProgressBar value={percent ?? 0} color={colors.accent} compact />
        </Pressable>
      ) : null}
      <ReadingStatusSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        busy={busy}
        error={error}
        exclusive={exclusive}
        inLibrary={inLibrary}
        inShopping={inShopping}
        statusOnly
        onSelectExclusive={async (kind) => {
          await onSelectExclusive(kind);
          setSheetOpen(false);
        }}
        onClearExclusive={async () => {
          await onClearExclusive();
          setSheetOpen(false);
        }}
        onToggleLibrary={onToggleLibrary}
        onToggleShopping={onToggleShopping}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.sm,
  },
  action: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: 2,
  },
  actionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    maxWidth: '100%',
  },
  actionText: {
    flexShrink: 1,
    textAlign: 'center',
  },
  progress: {
    gap: spacing.xs,
    paddingBottom: spacing.xs,
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
