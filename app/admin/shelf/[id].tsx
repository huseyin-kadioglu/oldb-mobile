import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  getEditorialShelf,
  getSearchSuggestions,
  publishEditorialShelf,
  replaceEditorialShelfItems,
  unpublishEditorialShelf,
  updateEditorialShelf,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, BookCover, Field, PrimaryButton, SecondaryButton } from '@/src/components/ui';
import type { EditorialShelf } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { palette, radii, spacing, typography } from '@/src/theme';

type SearchHit = {
  id: number;
  title?: string;
  authorName?: string | null;
  coverUrl?: string | null;
};

export default function AdminShelfEditScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Number(Array.isArray(params.id) ? params.id[0] : params.id);
  const [shelf, setShelf] = useState<EditorialShelf | null>(null);
  const [title, setTitle] = useState('');
  const [placement, setPlacement] = useState<'HOME' | 'DISCOVER' | 'BOTH'>('BOTH');
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const data = await getEditorialShelf(id);
      setShelf(data);
      setTitle(data.title ?? '');
      setPlacement(
        data.placement === 'HOME' || data.placement === 'DISCOVER' ? data.placement : 'BOTH'
      );
      setError(null);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    }
  }, [id, t]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    const handle = setTimeout(() => {
      setSearching(true);
      getSearchSuggestions(q, { signal: controller.signal })
        .then((data) => {
          if (!controller.signal.aborted) setHits(data.books ?? []);
        })
        .catch(() => {
          if (!controller.signal.aborted) setHits([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 280);
    return () => {
      controller.abort();
      clearTimeout(handle);
    };
  }, [query]);

  const items = shelf?.items ?? [];
  const published = shelf?.status === 'PUBLISHED';
  const statusLabel =
    shelf?.status === 'PUBLISHED'
      ? t('admin.statusPublished')
      : shelf?.status === 'INACTIVE'
        ? t('admin.statusInactive')
        : t('admin.statusDraft');

  const saveMeta = async () => {
    if (!shelf) return;
    setBusy(true);
    try {
      const next = await updateEditorialShelf(shelf.id, {
        title: title.trim(),
        description: shelf.description,
        sortOrder: shelf.sortOrder ?? 0,
        startsOn: shelf.startsOn,
        endsOn: shelf.endsOn,
        collectionUrl: shelf.collectionUrl,
        status: shelf.status,
        placement,
      });
      setShelf(next);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
      throw e;
    } finally {
      setBusy(false);
    }
  };

  const saveItems = async (nextItems: { bookId: number; position: number }[]) => {
    if (!shelf) return;
    const next = await replaceEditorialShelfItems(shelf.id, nextItems);
    setShelf(next);
  };

  const addBook = async (hit: SearchHit) => {
    if (items.some((item) => item.bookId === hit.id)) return;
    try {
      await saveItems([
        ...items.map((item, index) => ({
          bookId: item.bookId,
          position: index + 1,
        })),
        { bookId: hit.id, position: items.length + 1 },
      ]);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Field label={t('admin.shelfTitle')} value={title} onChangeText={setTitle} />

      <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <AppText>{statusLabel}</AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          {published ? t('admin.publishedHint') : t('admin.draftHint')}
        </AppText>
        {published ? (
          <SecondaryButton
            label={t('admin.unpublish')}
            onPress={async () => {
              if (!shelf) return;
              try {
                setShelf(await unpublishEditorialShelf(shelf.id));
              } catch (e) {
                setError(extractApiErrorMessage(e, t('common.error')));
              }
            }}
          />
        ) : (
          <PrimaryButton
            label={t('admin.publish')}
            disabled={items.length === 0}
            onPress={async () => {
              if (!shelf) return;
              try {
                await saveMeta();
                setShelf(await publishEditorialShelf(shelf.id));
              } catch (e) {
                setError(extractApiErrorMessage(e, t('common.error')));
              }
            }}
          />
        )}
      </View>

      <AppText variant="sectionTitle">{t('admin.booksInList')}</AppText>
      {items.length === 0 ? (
        <AppText color={colors.textSecondary}>{t('admin.listEmpty')}</AppText>
      ) : null}
      {items.map((item, index) => (
        <View
          key={item.bookId}
          style={[styles.bookRow, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <BookCover uri={item.coverUrl} width={36} height={54} />
          <View style={styles.bookMeta}>
            <AppText numberOfLines={2}>{item.title || item.bookId}</AppText>
            {item.authorName ? (
              <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                {item.authorName}
              </AppText>
            ) : null}
          </View>
          <View style={styles.bookActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('admin.moveUp')}
              disabled={index === 0}
              onPress={async () => {
                if (index === 0) return;
                const next = [...items];
                const tmp = next[index - 1];
                next[index - 1] = next[index];
                next[index] = tmp;
                await saveItems(next.map((row, i) => ({ bookId: row.bookId, position: i + 1 })));
              }}
              style={styles.iconBtn}
            >
              <FontAwesome
                name="chevron-up"
                size={14}
                color={index === 0 ? colors.textMuted : colors.primary}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('admin.removeBook')}
              onPress={async () => {
                await saveItems(
                  items
                    .filter((row) => row.bookId !== item.bookId)
                    .map((row, i) => ({ bookId: row.bookId, position: i + 1 }))
                );
              }}
              style={styles.iconBtn}
            >
              <FontAwesome name="times" size={14} color={colors.danger} />
            </Pressable>
          </View>
        </View>
      ))}

      <AppText variant="sectionTitle">{t('admin.searchBooks')}</AppText>
      <View
        style={[
          styles.searchField,
          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
        ]}
      >
        <FontAwesome name="search" size={14} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('discover.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          style={[styles.searchInput, { color: colors.text }]}
        />
        {query.length > 0 ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <FontAwesome name="times" size={14} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {query.trim().length > 0 && query.trim().length < 2 ? (
        <AppText variant="caption" color={colors.textMuted}>
          {t('discovery.searchHint')}
        </AppText>
      ) : null}
      {searching ? (
        <AppText variant="caption" color={colors.textSecondary}>
          {t('common.loading')}
        </AppText>
      ) : null}
      {hits.map((hit) => {
        const already = items.some((item) => item.bookId === hit.id);
        return (
          <Pressable
            key={hit.id}
            onPress={() => addBook(hit)}
            disabled={already}
            style={[styles.bookRow, { borderColor: colors.border, opacity: already ? 0.55 : 1 }]}
          >
            <BookCover uri={hit.coverUrl} width={36} height={54} />
            <View style={styles.bookMeta}>
              <AppText numberOfLines={2}>{hit.title}</AppText>
              {hit.authorName ? (
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                  {hit.authorName}
                </AppText>
              ) : null}
            </View>
            <AppText variant="caption" color={already ? colors.textMuted : colors.primary}>
              {already ? t('admin.alreadyAdded') : t('admin.addBook')}
            </AppText>
          </Pressable>
        );
      })}
      <AppText variant="caption" color={colors.textSecondary}>
        {t('admin.placement')}
      </AppText>
      <View style={styles.placements}>
        {(['HOME', 'DISCOVER', 'BOTH'] as const).map((value) => {
          const selected = placement === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setPlacement(value)}
              style={[
                styles.placement,
                {
                  borderColor: selected ? colors.accent : colors.border,
                  backgroundColor: selected ? colors.accent : colors.surface,
                },
              ]}
            >
              <AppText color={selected ? palette.darkBrown : colors.text}>
                {value === 'HOME'
                  ? t('admin.placementHome')
                  : value === 'DISCOVER'
                    ? t('admin.placementDiscover')
                    : t('admin.placementBoth')}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <PrimaryButton label={t('common.save')} onPress={saveMeta} loading={busy} />
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.screen,
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  placements: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  placement: {
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  statusCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.body.fontSize,
    paddingVertical: spacing.sm,
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.sm,
  },
  bookMeta: {
    flex: 1,
    gap: 2,
  },
  bookActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
