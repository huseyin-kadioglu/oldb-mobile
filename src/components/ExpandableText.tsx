import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

type Props = {
  text: string;
  collapsedLines?: number;
  moreLabel?: string;
  lessLabel?: string;
};

export function ExpandableText({
  text,
  collapsedLines = 4,
  moreLabel,
  lessLabel,
}: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [expanded, setExpanded] = useState(false);
  const [measuredLines, setMeasuredLines] = useState<number | null>(null);
  const likelyLong = text.length > 180;
  const needsToggle = measuredLines == null ? likelyLong : measuredLines > collapsedLines;

  return (
    <View style={styles.wrap}>
      <AppText
        color={colors.textSecondary}
        numberOfLines={expanded ? undefined : collapsedLines}
      >
        {text}
      </AppText>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.measure}
      >
        <AppText
          color={colors.textSecondary}
          onTextLayout={(event) => {
            setMeasuredLines(event.nativeEvent.lines.length);
          }}
        >
          {text}
        </AppText>
      </View>
      {needsToggle ? (
        <Pressable
          onPress={() => setExpanded((open) => !open)}
          hitSlop={8}
          style={styles.toggle}
          accessibilityRole="button"
        >
          <AppText color={colors.primary}>
            {expanded
              ? lessLabel ?? t('author.showLess')
              : moreLabel ?? t('author.showMore')}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  measure: {
    position: 'absolute',
    opacity: 0,
    left: 0,
    right: 0,
    zIndex: -1,
  },
  toggle: {
    minHeight: 32,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
});
