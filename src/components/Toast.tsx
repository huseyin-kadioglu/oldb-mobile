import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

export type ToastTone = 'success' | 'error' | 'info';

type Props = {
  message: string | null;
  tone?: ToastTone;
  onDismiss: () => void;
  durationMs?: number;
};

export function Toast({ message, tone = 'info', onDismiss, durationMs = 2800 }: Props) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [durationMs, message, onDismiss]);

  if (!message) return null;

  const backgroundColor =
    tone === 'success'
      ? colors.accent
      : tone === 'error'
        ? colors.danger
        : colors.surfaceElevated;
  const textColor = tone === 'info' ? colors.text : '#111';

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: Math.max(insets.bottom, spacing.md) + 56 }]}
    >
      <Pressable
        accessibilityRole="button"
        onPress={onDismiss}
        style={[styles.toast, { backgroundColor, borderColor: colors.border }]}
      >
        <AppText style={{ color: textColor }} numberOfLines={3}>
          {message}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    zIndex: 40,
  },
  toast: {
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.s12,
  },
});
