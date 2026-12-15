import { useCallback, useLayoutEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getBlockedUsers, unblockUser } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, LoadingBlock } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing } from '@/src/theme';

type BlockedUser = {
  userId: number;
  username: string;
  profileName?: string;
  avatarUrl?: string | null;
};

export default function BlockedUsersScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<BlockedUser[]>([]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('settings.blockedUsers') });
  }, [navigation, t]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await getBlockedUsers();
      setUsers(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingBlock />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}
      {users.length === 0 ? (
        <AppText color={colors.textMuted}>{t('settings.blockedEmpty')}</AppText>
      ) : (
        users.map((user) => (
          <View
            key={user.userId}
            style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}
          >
            <View style={{ flex: 1 }}>
              <AppText numberOfLines={1}>{user.profileName || user.username}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>
                @{user.username}
              </AppText>
            </View>
            <Pressable
              onPress={async () => {
                try {
                  await unblockUser(user.username);
                  setUsers((prev) => prev.filter((item) => item.userId !== user.userId));
                } catch (e) {
                  setError(extractApiErrorMessage(e, t('common.error')));
                }
              }}
            >
              <AppText variant="caption" color={colors.primary}>
                {t('block.unblock')}
              </AppText>
            </Pressable>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.screen,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
