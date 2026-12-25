import { useEffect, useLayoutEffect, useState } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getProfileSummary, updateProfile, uploadAvatar } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import { AppText, Field, PrimaryButton } from '@/src/components/ui';
import { useAuth } from '@/src/context/AuthContext';
import { useDataRefresh } from '@/src/context/DataRefreshContext';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { pickAvatarImage } from '@/src/media/pickAvatar';
import { spacing } from '@/src/theme';

const BIO_ACCESSORY_ID = 'edit-profile-bio-done';

export default function EditProfileScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const navigation = useNavigation();
  const router = useRouter();
  const { patchUser } = useAuth();
  const { invalidate } = useDataRefresh();

  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [goal, setGoal] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [pendingAvatarUrl, setPendingAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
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
        setAvatarUrl(profile.avatarUrl ?? null);
        setPendingAvatarUrl(profile.pendingAvatarUrl ?? null);
      })
      .catch(() => {
        // Keep empty form; user can still edit.
      });
  }, []);

  const preview = resolveMediaUrl(pendingAvatarUrl || avatarUrl);

  const pickAvatar = async () => {
    try {
      const asset = await pickAvatarImage();
      if (!asset) return;
      setPhotoBusy(true);
      setError(null);
      const next = await uploadAvatar(asset);
      setAvatarUrl(next.avatarUrl ?? null);
      setPendingAvatarUrl(next.pendingAvatarUrl ?? null);
      if (next.avatarUrl && !next.pendingAvatarUrl) {
        await patchUser({ avatarUrl: next.avatarUrl });
      }
      invalidate();
    } catch (e) {
      if (e instanceof Error && e.message === 'PHOTO_PERMISSION') {
        setError(t('profile.photoPermission'));
      } else {
        setError(extractApiErrorMessage(e, t('profile.photoFailed')));
      }
    } finally {
      setPhotoBusy(false);
    }
  };

  const onSave = async () => {
    const yearlyBookGoal = goal.trim() ? Number(goal.trim()) : 0;
    if (goal.trim() && (!Number.isFinite(yearlyBookGoal) || yearlyBookGoal < 0)) {
      setError(t('profile.invalidGoal'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const updated = await updateProfile({
        bio: bio.trim(),
        location: location.trim(),
        yearlyBookGoal,
      });
      await patchUser({
        profileName: updated.profileName ?? updated.username,
        avatarUrl: updated.avatarUrl ?? null,
      });
      invalidate();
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
      <ScrollView
        contentContainerStyle={styles.wrap}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Pressable
          onPress={pickAvatar}
          disabled={photoBusy}
          style={styles.photoBlock}
          accessibilityLabel={t('profile.changePhoto')}
        >
          <View
            style={[
              styles.avatar,
              { borderColor: colors.accent, backgroundColor: colors.surface },
            ]}
          >
            {preview ? (
              <Image source={{ uri: preview }} style={styles.avatarImage} contentFit="cover" />
            ) : (
              <AppText variant="caption" color={colors.textSecondary}>
                {t('profile.changePhoto')}
              </AppText>
            )}
          </View>
          <AppText variant="caption" color={colors.primary}>
            {t('profile.changePhoto')}
          </AppText>
          {pendingAvatarUrl ? (
            <AppText variant="caption" color={colors.accent}>
              {t('book.avatarPending')}
            </AppText>
          ) : null}
        </Pressable>
        <Field
          label={t('profile.bio')}
          value={bio}
          onChangeText={setBio}
          autoCapitalize="sentences"
          multiline
          inputAccessoryViewID={Platform.OS === 'ios' ? BIO_ACCESSORY_ID : undefined}
        />
        <Field
          label={t('profile.location')}
          value={location}
          onChangeText={setLocation}
          autoCapitalize="words"
        />
        <Field
          label={t('profile.goal')}
          value={goal}
          onChangeText={setGoal}
          keyboardType="numeric"
        />
        {error ? <AppText color={colors.danger}>{error}</AppText> : null}
        <PrimaryButton
          label={t('common.save')}
          onPress={onSave}
          loading={loading || photoBusy}
        />
      </ScrollView>
      {Platform.OS === 'ios' ? (
        <InputAccessoryView nativeID={BIO_ACCESSORY_ID}>
          <View style={[styles.accessory, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.done')}
              onPress={() => Keyboard.dismiss()}
              hitSlop={8}
              style={styles.accessoryButton}
            >
              <AppText color={colors.primary}>{t('common.done')}</AppText>
            </Pressable>
          </View>
        </InputAccessoryView>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  photoBlock: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  avatar: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 112,
    height: 112,
  },
  accessory: {
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  accessoryButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
});
