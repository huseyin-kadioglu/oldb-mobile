import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';

import { resolveMediaUrl } from '@/src/api/config';
import { AppText } from '@/src/components/ui';
import type { UserDiscovery } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

type Props = {
  user: UserDiscovery;
  onPress: () => void;
  onFollowToggle?: () => void;
  followBusy?: boolean;
};

function initials(value?: string): string {
  const parts = (value || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
  return letters || '?';
}

export function UserDiscoveryRow({ user, onPress, onFollowToggle, followBusy }: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const label = user.profileName || user.username || '?';
  const handle = user.username;
  const avatar = resolveMediaUrl(user.avatarUrl);
  const following = !!user.following;

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [styles.identity, { opacity: pressed ? 0.78 : 1 }]}
      >
        <View style={[styles.avatar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.avatarImage} contentFit="cover" />
          ) : (
            <AppText style={styles.initials}>{initials(label)}</AppText>
          )}
        </View>
        <View style={styles.meta}>
          <AppText numberOfLines={1} style={styles.name}>
            {label}
          </AppText>
          {handle ? (
            <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
              @{handle}
              {user.followerCount != null
                ? ` · ${t('discovery.followerCount', { count: user.followerCount })}`
                : ''}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      {onFollowToggle && handle ? (
        <Pressable
          accessibilityRole="button"
          disabled={followBusy}
          onPress={onFollowToggle}
          style={[
            styles.follow,
            {
              borderColor: following ? colors.border : colors.accent,
              opacity: followBusy ? 0.55 : 1,
            },
          ]}
        >
          <AppText
            variant="caption"
            color={following ? colors.textSecondary : colors.accent}
            numberOfLines={1}
          >
            {following ? t('profile.followingState') : t('profile.follow')}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    paddingVertical: spacing.s12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  identity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    minWidth: 0,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 40,
    height: 40,
  },
  initials: {
    fontFamily: 'Georgia',
    fontSize: 14,
    fontWeight: '600',
  },
  meta: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  name: {
    fontFamily: 'Georgia',
    fontSize: 15,
    fontWeight: '600',
  },
  follow: {
    minHeight: 30,
    paddingHorizontal: spacing.s12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
