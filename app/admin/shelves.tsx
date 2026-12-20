import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { createEditorialShelf, listEditorialShelves } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, Field, PrimaryButton } from '@/src/components/ui';
import type { EditorialShelf } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

export default function AdminShelvesScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const [items, setItems] = useState<EditorialShelf[]>([]);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  const create = async () => {
    setBusy(true);
    try {
      const created = await createEditorialShelf({ title: title.trim(), sortOrder: items.length });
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
      <Field label={t('admin.shelfTitle')} value={title} onChangeText={setTitle} />
      <PrimaryButton
        label={t('admin.createShelf')}
        onPress={create}
        loading={busy}
        disabled={!title.trim()}
      />
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}
      {items.map((shelf) => (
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
            {shelf.placement === 'HOME'
              ? t('admin.placementHome')
              : shelf.placement === 'DISCOVER'
                ? t('admin.placementDiscover')
                : t('admin.placementBoth')}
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
