import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
  TextStyle,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { Image } from 'expo-image';

import { resolveMediaUrl } from '@/src/api/config';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing, typography } from '@/src/theme';

export function Screen({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const colors = useThemeColors();
  return (
    <View style={[{ flex: 1, backgroundColor: colors.background }, style]}>
      {children}
    </View>
  );
}

export function AppText({
  children,
  variant = 'body',
  color,
  style,
  numberOfLines,
  onTextLayout,
}: {
  children: React.ReactNode;
  variant?: keyof typeof typography;
  color?: string;
  style?: TextStyle;
  numberOfLines?: number;
  onTextLayout?: (event: { nativeEvent: { lines: unknown[] } }) => void;
}) {
  const colors = useThemeColors();
  return (
    <Text
      numberOfLines={numberOfLines}
      onTextLayout={onTextLayout}
      style={[typography[variant], { color: color ?? colors.text }, style]}
    >
      {children}
    </Text>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.primary,
          opacity: disabled || loading ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors.primaryContrast} />
      ) : (
        <Text style={[typography.button, { color: colors.primaryContrast }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles.secondaryButton,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.surface : 'transparent',
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text style={[typography.button, { color: colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  secureTextEntry,
  autoCapitalize = 'none',
  keyboardType = 'default',
  placeholder,
  multiline,
  returnKeyType,
  onSubmitEditing,
  inputAccessoryViewID,
  hint,
  showPasswordLabel,
  hidePasswordLabel,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'email-address' | 'numeric';
  placeholder?: string;
  multiline?: boolean;
  returnKeyType?: 'done' | 'next' | 'go';
  onSubmitEditing?: () => void;
  inputAccessoryViewID?: string;
  hint?: string;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
}) {
  const colors = useThemeColors();
  const [visible, setVisible] = useState(false);
  const hidden = !!secureTextEntry && !visible;
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="label" color={colors.textSecondary}>
        {label}
      </AppText>
      <View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={hidden}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          multiline={multiline}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          inputAccessoryViewID={inputAccessoryViewID}
          blurOnSubmit={!multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[
            styles.input,
            multiline ? styles.inputMultiline : null,
            secureTextEntry ? styles.inputWithToggle : null,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? hidePasswordLabel : showPasswordLabel}
            onPress={() => setVisible((v) => !v)}
            hitSlop={8}
            style={styles.passwordToggle}
          >
            <FontAwesome
              name={visible ? 'eye-slash' : 'eye'}
              size={16}
              color={colors.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>
      {hint ? (
        <AppText variant="caption" color={colors.textMuted}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

export function BookCover({
  uri,
  width = 72,
  height = 108,
}: {
  uri?: string | null;
  width?: number;
  height?: number;
}) {
  const colors = useThemeColors();
  const resolved = resolveMediaUrl(uri);
  return (
    <View
      style={[
        styles.cover,
        {
          width,
          height,
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      {resolved ? (
        <Image
          source={{ uri: resolved }}
          style={{ width, height, borderRadius: radii.cover }}
          contentFit="cover"
          transition={200}
        />
      ) : null}
    </View>
  );
}

export function ProgressBar({
  value,
  color,
  compact,
}: {
  value: number;
  color?: string;
  compact?: boolean;
}) {
  const colors = useThemeColors();
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <View
      style={[
        styles.progressTrack,
        compact ? styles.progressTrackCompact : null,
        { backgroundColor: colors.border },
      ]}
    >
      <View
        style={[
          styles.progressFill,
          { width: `${clamped}%`, backgroundColor: color ?? colors.progress },
        ]}
      />
    </View>
  );
}

export function EmptyState({ message }: { message: string }) {
  const colors = useThemeColors();
  return (
    <View style={styles.empty}>
      <AppText color={colors.textSecondary} style={{ textAlign: 'center' }}>
        {message}
      </AppText>
    </View>
  );
}

export function LoadingBlock() {
  const colors = useThemeColors();
  return (
    <View style={styles.empty}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  secondaryButton: {
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  input: {
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.s12,
    fontSize: 16,
  },
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  inputWithToggle: {
    paddingRight: 44,
  },
  passwordToggle: {
    position: 'absolute',
    right: 12,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    minWidth: 32,
    minHeight: 44,
  },
  cover: {
    borderRadius: radii.cover,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  progressTrack: {
    width: '100%',
    alignSelf: 'stretch',
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressTrackCompact: {
    height: 3,
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  empty: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
