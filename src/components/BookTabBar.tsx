import { Pressable, StyleSheet, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/src/components/ui';
import { useThemeColors } from '@/src/hooks/useThemeColors';

const TABS: {
  href: Href;
  icon: 'home' | 'search' | 'newspaper-o' | 'book' | 'user';
  label: 'tabs.home' | 'tabs.discover' | 'tabs.activity' | 'tabs.library' | 'tabs.profile';
}[] = [
  { href: '/(tabs)', icon: 'home', label: 'tabs.home' },
  { href: '/(tabs)/discover', icon: 'search', label: 'tabs.discover' },
  { href: '/(tabs)/activity', icon: 'newspaper-o', label: 'tabs.activity' },
  { href: '/(tabs)/library', icon: 'book', label: 'tabs.library' },
  { href: '/(tabs)/profile', icon: 'user', label: 'tabs.profile' },
];

export function BookTabBar() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {TABS.map((tab) => (
        <Pressable
          key={tab.label}
          accessibilityRole="button"
          accessibilityLabel={t(tab.label)}
          onPress={() => {
            router.dismissTo('/(tabs)');
            router.navigate(tab.href);
          }}
          style={({ pressed }) => [styles.item, { opacity: pressed ? 0.7 : 1 }]}
        >
          <FontAwesome name={tab.icon} size={16} color={colors.tabInactive} />
          <AppText variant="caption" color={colors.tabInactive} numberOfLines={1}>
            {t(tab.label)}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
  },
  item: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
});
