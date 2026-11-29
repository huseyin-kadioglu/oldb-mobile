import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect, useRouter } from 'expo-router';

import { getUnreadNotificationCount } from '@/src/api/apiService';
import { AppText } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { palette } from '@/src/theme';

export function NotificationBell() {
  const colors = useThemeColors();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [count, setCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!isAuthenticated) {
        setCount(0);
        return;
      }
      let active = true;
      getUnreadNotificationCount()
        .then((next) => {
          if (active) setCount(next);
        })
        .catch(() => {
          if (active) setCount(0);
        });
      return () => {
        active = false;
      };
    }, [isAuthenticated])
  );

  if (!isAuthenticated) return null;

  return (
    <Pressable
      onPress={() => router.push('/notifications')}
      hitSlop={8}
      style={styles.hit}
    >
      <FontAwesome name="bell-o" size={20} color={colors.text} />
      {count > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.accent }]}>
          <AppText variant="caption" color={palette.darkBrown}>
            {count > 99 ? '99+' : String(count)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
});
