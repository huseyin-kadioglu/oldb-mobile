import { useEffect, useLayoutEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getProfileSummary, updateProfile } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, Field, PrimaryButton } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function EditProfileScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const navigation = useNavigation();
  const router = useRouter();
  const { patchUser } = useAuth();

  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [goal, setGoal] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: t('settings.editProfile') });
  }, [navigation, t]);

  useEffect(() => {
    getProfileSummary()
      .then((profile) => {
        setBio(profile.bio ?? '');
        setLocation(profile.location ?? '');
        setGoal(profile.yearlyBookGoal != null ? String(profile.yearlyBookGoal) : '');
      })
      .catch(() => {
        // Keep empty form; user can still edit.
      });
  }, []);

  const onSave = async () => {
    setLoading(true);
    setError(null);
    try {
      const yearlyBookGoal = goal.trim() ? Number(goal.trim()) : undefined;
      if (goal.trim() && (!Number.isFinite(yearlyBookGoal) || (yearlyBookGoal ?? 0) < 0)) {
        setError(t('profile.invalidGoal'));
        return;
      }
      const updated = await updateProfile({
        bio: bio.trim() || undefined,
        location: location.trim() || undefined,
        yearlyBookGoal,
      });
      await patchUser({
        profileName: updated.profileName ?? updated.username,
        avatarUrl: updated.avatarUrl ?? null,
      });
      router.back();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <Field label={t('profile.bio')} value={bio} onChangeText={setBio} />
        <Field label={t('profile.location')} value={location} onChangeText={setLocation} />
        <Field
          label={t('profile.goal')}
          value={goal}
          onChangeText={setGoal}
          keyboardType="number-pad"
        />
        {error ? <AppText color={colors.danger}>{error}</AppText> : null}
        <PrimaryButton label={t('common.save')} onPress={onSave} loading={loading} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    padding: spacing.screen,
    gap: spacing.md,
  },
});
