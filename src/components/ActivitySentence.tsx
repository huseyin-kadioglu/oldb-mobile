import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText, BookCover } from '@/src/components/ui';
import type { ProfileActivity } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import i18n from '@/src/i18n';
import { spacing } from '@/src/theme';

function formatDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const locale = i18n.language?.startsWith('en') ? 'en' : 'tr';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

function actorPrefix(name?: string): string {
  const trimmed = name?.trim();
  if (!trimmed) return '';
  return i18n.language?.startsWith('en') ? `${trimmed} ` : `${trimmed}, `;
}

const ICONS: Record<string, ComponentProps<typeof FontAwesome>['name']> = {
  READ: 'book',
  COMPLETED: 'check',
  READLIST: 'bookmark',
  LIBRARY: 'inbox',
  SHOPPING: 'shopping-cart',
  DROPPED: 'pause',
  FAVOURITE: 'heart',
  LIKE: 'thumbs-up',
  REVIEW: 'comment',
  DEFAULT: 'circle',
};

export function ActivitySentence({
  item,
  actorName,
  compact,
}: {
  item: ProfileActivity;
  actorName?: string;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const actor = compact ? '' : actorPrefix(actorName);
  const title = item.bookTitle || t('notifications.aBook');
  const status = item.status || 'DEFAULT';
  const sentence = t(`activity.sentence.${status}`, {
    actor,
    title,
    defaultValue: t('activity.sentence.DEFAULT', { actor, title }),
  });
  const when = formatDate(item.updateDate || item.readDate);

  const icon = ICONS[status] ?? ICONS.DEFAULT;

  return (
    <Pressable
      style={[styles.row, compact ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, paddingBottom: spacing.sm } : null]}
      onPress={() => item.bookId && router.push(`/book/${item.bookId}`)}
    >
      {compact ? (
        <View style={[styles.icon, { borderColor: colors.border }]}>
          <FontAwesome name={icon} size={14} color={colors.primary} />
        </View>
      ) : (
        <BookCover uri={item.coverUrl} width={40} height={60} />
      )}
      <View style={styles.meta}>
        <AppText>
          {compact ? t(`activity.${status}`, { defaultValue: sentence }) : sentence}
          {compact ? ` · ${title}` : ''}
        </AppText>
        {item.comment?.trim() ? (
          <AppText color={colors.textSecondary} numberOfLines={4}>
            {item.comment.trim()}
          </AppText>
        ) : null}
        {when ? (
          <AppText variant="caption" color={colors.textMuted}>
            {when}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.s12,
    alignItems: 'flex-start',
  },
  meta: {
    flex: 1,
    gap: spacing.xs,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
});
