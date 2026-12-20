import { useCallback, useLayoutEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getAccountSettings } from '@/src/api/apiService';
import { API_BASE_URL } from '@/src/api/config';
import { AppText } from '@/src/components/ui';
import {
  COMMUNITY_GUIDELINES_URL,
  PRIVACY_URL,
  SUPPORT_URL,
  TERMS_URL,
} from '@/src/config/appLinks';
import { useAuth } from '@/src/context/AuthContext';
import { isStaffRole } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

type RowProps = {
  icon: ComponentProps<typeof FontAwesome>['name'];
  label: string;
  onPress?: () => void;
  danger?: boolean;
  chevron?: boolean;
  value?: string;
};

function SettingsRow({ icon, label, onPress, danger, chevron = true, value }: RowProps) {
  const colors = useThemeColors();
  const tint = danger ? colors.danger : colors.accent;
  const content = (
    <View style={styles.rowInner}>
      <FontAwesome name={icon} size={16} color={tint} style={styles.rowIcon} />
      <AppText style={{ flex: 1 }} color={danger ? colors.danger : colors.text}>
        {label}
      </AppText>
      {value ? (
        <AppText variant="caption" color={colors.textMuted} numberOfLines={1} style={styles.value}>
          {value}
        </AppText>
      ) : null}
      {chevron && onPress ? (
        <FontAwesome name="chevron-right" size={12} color={colors.textMuted} />
      ) : null}
    </View>
  );
  if (!onPress) {
    return <View style={styles.row}>{content}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.75 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useThemeColors();
  return (
    <View style={styles.section}>
      <AppText variant="label" color={colors.textMuted} style={styles.sectionTitle}>
        {title}
      </AppText>
      <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        {children}
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const navigation = useNavigation();
  const { user, signOut } = useAuth();
  const [canChangePassword, setCanChangePassword] = useState(true);
  const [authProvider, setAuthProvider] = useState(user?.authProvider ?? 'EMAIL');
  const [email, setEmail] = useState(user?.email ?? '');

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('settings.title') });
  }, [navigation, t]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getAccountSettings()
        .then((account) => {
          if (!active) return;
          setCanChangePassword(!!account.canChangePassword);
          setAuthProvider(account.authProvider ?? 'EMAIL');
          setEmail(account.email ?? '');
        })
        .catch(() => {
          // Keep session-derived fallbacks.
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const version =
    Constants.expoConfig?.version ||
    Constants.nativeAppVersion ||
    '1.0.0';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      {__DEV__ ? (
        <View style={styles.devBox}>
          <AppText variant="caption" color={colors.textMuted}>
            {t('settings.apiHint')}
          </AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {API_BASE_URL}
          </AppText>
        </View>
      ) : null}

      {isStaffRole(user?.role) ? (
        <Section title={t('admin.title')}>
          <SettingsRow
            icon="shield"
            label={t('admin.title')}
            onPress={() => router.push('/admin')}
          />
        </Section>
      ) : null}

      <Section title={t('settings.sectionAccount')}>
        <SettingsRow
          icon="user"
          label={t('settings.editProfile')}
          onPress={() => router.push('/settings/edit-profile')}
        />
        <SettingsRow icon="envelope" label={t('settings.email')} value={email || '—'} chevron={false} />
        {canChangePassword ? (
          <SettingsRow
            icon="lock"
            label={t('settings.changePassword')}
            onPress={() => router.push('/settings/change-password')}
          />
        ) : null}
        <SettingsRow
          icon="link"
          label={t('settings.loginMethods')}
          onPress={() => router.push('/settings/login-methods')}
        />
      </Section>

      <Section title={t('settings.sectionPreferences')}>
        <SettingsRow
          icon="globe"
          label={t('settings.language')}
          onPress={() => router.push('/settings/language')}
        />
        <SettingsRow
          icon="ban"
          label={t('settings.blockedUsers')}
          onPress={() => router.push('/settings/blocked-users')}
        />
      </Section>

      <Section title={t('settings.sectionSupport')}>
        <SettingsRow
          icon="shield"
          label={t('settings.privacy')}
          onPress={() => Linking.openURL(PRIVACY_URL)}
        />
        <SettingsRow
          icon="file-text-o"
          label={t('settings.terms')}
          onPress={() => Linking.openURL(TERMS_URL)}
        />
        <SettingsRow
          icon="book"
          label={t('settings.communityGuidelines')}
          onPress={() => Linking.openURL(COMMUNITY_GUIDELINES_URL)}
        />
        <SettingsRow
          icon="commenting-o"
          label={t('settings.contact')}
          onPress={() => Linking.openURL(SUPPORT_URL)}
        />
      </Section>

      <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <SettingsRow
          icon="sign-out"
          label={t('auth.logout')}
          chevron={false}
          onPress={async () => {
            await signOut();
            router.replace('/(auth)/login');
          }}
        />
        <SettingsRow
          icon="trash-o"
          label={t('settings.deleteAccount')}
          danger
          onPress={() => router.push('/settings/delete-account')}
        />
      </View>

      <AppText variant="caption" color={colors.textMuted} style={styles.version}>
        OLDB v{version}
        {authProvider && authProvider !== 'EMAIL' ? ` · ${authProvider}` : ''}
      </AppText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.screen,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  section: {
    gap: spacing.s8,
  },
  sectionTitle: {
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginLeft: 2,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    overflow: 'hidden',
  },
  row: {
    minHeight: 52,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
  },
  rowIcon: {
    width: 20,
    textAlign: 'center',
  },
  value: {
    maxWidth: '42%',
    textAlign: 'right',
  },
  version: {
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  devBox: {
    gap: 4,
  },
});
