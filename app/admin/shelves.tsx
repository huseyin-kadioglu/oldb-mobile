import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { createEditorialShelf, listEditorialShelves } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, Field, PrimaryButton } from '@/src/components/ui';
import type { EditorialShelf } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

function matchesPlacement(
  shelf: EditorialShelf,
  placement: 'HOME' | 'DISCOVER'
): boolean {
  const value = shelf.placement || 'BOTH';
  return value === placement || value === 'BOTH';
}

export default function AdminShelvesScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ placement?: string | string[] }>();
  const rawPlacement = Array.isArray(params.placement) ? params.placement[0] : params.placement;
  const placement: 'HOME' | 'DISCOVER' = rawPlacement === 'DISCOVER' ? 'DISCOVER' : 'HOME';
  const [items, setItems] = useState<EditorialShelf[]>([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: placement === 'DISCOVER' ? t('admin.discoverShelves') : t('admin.homeShelves'),
    });
  }, [navigation, placement, t]);

  const load = useCallback(async () => {
    try {
      const data = await listEditorialShelves();
      setItems(data.items ?? []);
      setError(null);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const visible = useMemo(
    () => items.filter((shelf) => matchesPlacement(shelf, placement)),
    [items, placement]
  );

  const create = async () => {
    setBusy(true);
    try {
      const created = await createEditorialShelf({
        title: title.trim(),
        sortOrder: visible.length,
        placement,
      });
      setTitle('');
      router.push({ pathname: '/admin/shelf/[id]', params: { id: String(created.id) } });
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <AppText color={colors.textSecondary}>
        {placement === 'DISCOVER' ? t('admin.discoverSectionHint') : t('admin.homeSectionHint')}
      </AppText>
      <Field label={t('admin.shelfTitle')} value={title} onChangeText={setTitle} />
      <PrimaryButton
        label={t('admin.createShelf')}
        onPress={create}
        loading={busy}
        disabled={!title.trim()}
      />
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}
      {visible.map((shelf) => (
        <Pressable
          key={shelf.id}
          onPress={() =>
            router.push({ pathname: '/admin/shelf/[id]', params: { id: String(shelf.id) } })
          }
          style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <AppText>{shelf.title}</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            {shelf.status === 'PUBLISHED'
              ? t('admin.statusPublished')
              : shelf.status === 'INACTIVE'
                ? t('admin.statusInactive')
                : t('admin.statusDraft')}
            {' · '}
            {t('library.bookCount', { count: shelf.itemCount ?? 0 })}
          </AppText>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.screen,
    gap: spacing.md,
  },
  row: {
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.xs,
  },
});
