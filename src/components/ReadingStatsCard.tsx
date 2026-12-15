import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';
import { fonts, radii, spacing } from '@/src/theme';

function formatCount(value: number): string {
  const tag = i18n.language?.startsWith('en') ? 'en' : 'tr';
  return new Intl.NumberFormat(tag, { useGrouping: true }).format(value);
}

type Props = {
  booksRead: number;
  booksThisYear: number;
  libraryCount: number;
  streakDays: number;
  yearlyGoal?: number | null;
};

export function ReadingStatsCard({
  booksRead,
  booksThisYear,
  libraryCount,
  streakDays,
  yearlyGoal,
}: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const year = new Date().getFullYear();
  const hasGoal = yearlyGoal != null && yearlyGoal > 0;
  const pct = hasGoal
    ? Math.min(100, Math.round((100 * booksThisYear) / (yearlyGoal || 1)))
    : 0;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <AppText variant="caption" color={colors.textSecondary} style={styles.eyebrow}>
        {t('profile.yearlyGoalHeading', { year })}
      </AppText>

      {hasGoal ? (
        <View style={styles.goalBlock}>
          <View style={styles.goalRow}>
            <Text style={[styles.goalNow, { color: colors.text }]}>
              {formatCount(booksThisYear)}
            </Text>
            <Text style={[styles.goalOf, { color: colors.textMuted }]}>
              {' / '}
              {formatCount(yearlyGoal || 0)}
            </Text>
            <AppText variant="caption" color={colors.textSecondary} style={styles.goalUnit}>
              {t('profile.goalBooks')}
            </AppText>
            <Text style={[styles.goalPct, { color: colors.progress }]}>
              %{pct}
            </Text>
          </View>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.fill,
                {
                  width: `${pct}%`,
                  backgroundColor: colors.progress,
                },
              ]}
            />
          </View>
        </View>
      ) : (
        <AppText variant="bodySmall" color={colors.textMuted}>
          {t('profile.noYearlyGoal')}
        </AppText>
      )}

      <View style={[styles.kpiRow, { borderTopColor: colors.border }]}>
        <Kpi label={t('profile.statsBooks')} value={formatCount(booksRead)} />
        <View style={[styles.kpiDivider, { backgroundColor: colors.border }]} />
        <Kpi label={t('profile.libraryBooks')} value={formatCount(libraryCount)} />
        <View style={[styles.kpiDivider, { backgroundColor: colors.border }]} />
        <Kpi label={t('profile.statsStreak')} value={formatCount(streakDays)} />
      </View>
    </View>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  const colors = useThemeColors();
  return (
    <View style={styles.kpi}>
      <Text style={[styles.kpiValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
      <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.s12,
    paddingTop: spacing.s12,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  eyebrow: {
    letterSpacing: 0.2,
  },
  goalBlock: {
    gap: spacing.sm,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: 2,
  },
  goalNow: {
    fontFamily: fonts.body,
    fontSize: 28,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.6,
    lineHeight: 32,
  },
  goalOf: {
    fontFamily: fonts.body,
    fontSize: 16,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    lineHeight: 22,
  },
  goalUnit: {
    marginLeft: spacing.xs,
  },
  goalPct: {
    marginLeft: 'auto',
    fontFamily: fonts.body,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  track: {
    width: '100%',
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  kpiRow: {
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
  },
  kpi: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  kpiDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginVertical: 2,
  },
  kpiValue: {
    fontFamily: fonts.body,
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    lineHeight: 18,
  },
});
