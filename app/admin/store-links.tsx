import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  deleteCatalogStoreLink,
  getStoreLinkGaps,
  listCatalogStoreLinks,
  searchEditorialShelfBooks,
  upsertCatalogStoreLink,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, BookCover, Field, PrimaryButton, SecondaryButton } from '@/src/components/ui';
import type { BookStoreLink } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

type BookRow = {
  bookId: number;
  title?: string;
  authorName?: string | null;
  coverUrl?: string | null;
  isbn?: string | null;
  hasAmazonTr?: boolean;
  hasKitapyurdu?: boolean;
};

export default function AdminStoreLinksScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<BookRow[]>([]);
  const [gaps, setGaps] = useState<BookRow[]>([]);
  const [selected, setSelected] = useState<BookRow | null>(null);
  const [links, setLinks] = useState<BookStoreLink[]>([]);
  const [amazonUrl, setAmazonUrl] = useState('');
  const [kyUrl, setKyUrl] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadGaps = useCallback(async () => {
    try {
      const data = await getStoreLinkGaps('ANY', 20);
      setGaps(
        ((data.items ?? []) as Array<Record<string, unknown>>).map((row) => ({
          bookId: Number(row.bookId),
          title: typeof row.title === 'string' ? row.title : undefined,
          isbn: typeof row.isbn === 'string' ? row.isbn : null,
          hasAmazonTr: !!row.hasAmazonTr,
          hasKitapyurdu: !!row.hasKitapyurdu,
        }))
      );
      setError(null);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    }
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      loadGaps();
    }, [loadGaps])
  );

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      setSearching(false);
      return;
    }
    const handle = setTimeout(() => {
      setSearching(true);
      searchEditorialShelfBooks(q)
        .then((data) => {
          setHits(
            (data.items ?? []).map((item) => ({
              bookId: item.id,
              title: item.title,
              authorName: item.authorName,
              coverUrl: item.coverUrl,
              isbn: item.isbn,
            }))
          );
        })
        .catch((e) => setError(extractApiErrorMessage(e, t('common.error'))))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, t]);

  const openBook = async (row: BookRow) => {
    setSelected(row);
    setAmazonUrl('');
    setKyUrl('');
    try {
      const data = await listCatalogStoreLinks(row.bookId);
      const nextLinks = data.links ?? [];
      setLinks(nextLinks);
      const amazon = nextLinks.find((link) => link.storeCode === 'AMAZON_TR');
      const ky = nextLinks.find((link) => link.storeCode === 'KITAPYURDU');
      setAmazonUrl(amazon?.productUrl ?? '');
      setKyUrl(ky?.productUrl ?? '');
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    }
  };

  const searchUrl = (
    store: 'AMAZON_TR' | 'KITAPYURDU',
    title?: string,
    isbn?: string | null
  ) => {
    const q = encodeURIComponent((isbn && isbn.trim()) || title || '');
    return store === 'AMAZON_TR'
      ? `https://www.amazon.com.tr/s?k=${q}`
      : `https://www.kitapyurdu.com/index.php?route=product/search&filter_name=${q}`;
  };

  const amazonLink = links.find((link) => link.storeCode === 'AMAZON_TR');
  const kyLink = links.find((link) => link.storeCode === 'KITAPYURDU');

  const saveLink = async (storeCode: 'AMAZON_TR' | 'KITAPYURDU', productUrl: string) => {
    if (!selected) return;
    try {
      await upsertCatalogStoreLink(selected.bookId, {
        storeCode,
        productUrl: productUrl.trim(),
        isbn: selected.isbn,
        active: true,
      });
      await openBook(selected);
      await loadGaps();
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
      <AppText color={colors.textSecondary}>{t('admin.storeHint')}</AppText>
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}
      {selected ? (
        <View style={styles.block}>
          <View style={styles.bookRow}>
            <BookCover uri={selected.coverUrl} width={48} height={72} />
            <View style={styles.bookMeta}>
              <AppText variant="sectionTitle">{selected.title}</AppText>
              {selected.authorName ? (
                <AppText variant="caption" color={colors.textSecondary}>
                  {selected.authorName}
                </AppText>
              ) : null}
              {selected.isbn ? (
                <AppText variant="caption" color={colors.textSecondary}>
                  ISBN {selected.isbn}
                </AppText>
              ) : (
                <AppText variant="caption" color={colors.textMuted}>
                  {t('admin.isbnUnknown')}
                </AppText>
              )}
            </View>
          </View>
          <View style={[styles.storeCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <View style={styles.storeHead}>
              <AppText>Amazon TR</AppText>
              <AppText variant="caption" color={amazonLink ? colors.primary : colors.textMuted}>
                {amazonLink ? t('admin.storeSaved') : t('admin.storeMissing')}
              </AppText>
            </View>
            <SecondaryButton
              label={t('admin.searchAmazon')}
              onPress={() => Linking.openURL(searchUrl('AMAZON_TR', selected.title, selected.isbn))}
            />
            <Field
              label={t('admin.storeUrl')}
              value={amazonUrl}
              onChangeText={setAmazonUrl}
              autoCapitalize="none"
            />
            <PrimaryButton
              label={t('admin.saveAmazon')}
              onPress={() => saveLink('AMAZON_TR', amazonUrl)}
              disabled={!amazonUrl.trim()}
            />
            {amazonLink?.id ? (
              <SecondaryButton
                label={t('admin.removeLink')}
                onPress={async () => {
                  await deleteCatalogStoreLink(amazonLink.id!);
                  await openBook(selected);
                  await loadGaps();
                }}
              />
            ) : null}
          </View>
          <View style={[styles.storeCard, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <View style={styles.storeHead}>
              <AppText>Kitapyurdu</AppText>
              <AppText variant="caption" color={kyLink ? colors.primary : colors.textMuted}>
                {kyLink ? t('admin.storeSaved') : t('admin.storeMissing')}
              </AppText>
            </View>
            <SecondaryButton
              label={t('admin.searchKitapyurdu')}
              onPress={() => Linking.openURL(searchUrl('KITAPYURDU', selected.title, selected.isbn))}
            />
            <Field
              label={t('admin.storeUrl')}
              value={kyUrl}
              onChangeText={setKyUrl}
              autoCapitalize="none"
            />
            <PrimaryButton
              label={t('admin.saveKitapyurdu')}
              onPress={() => saveLink('KITAPYURDU', kyUrl)}
              disabled={!kyUrl.trim()}
            />
            {kyLink?.id ? (
              <SecondaryButton
                label={t('admin.removeLink')}
                onPress={async () => {
                  await deleteCatalogStoreLink(kyLink.id!);
                  await openBook(selected);
                  await loadGaps();
                }}
              />
            ) : null}
          </View>
          <SecondaryButton
            label={t('admin.backToGaps')}
            onPress={() => {
              setSelected(null);
              setLinks([]);
            }}
          />
        </View>
      ) : (
        <>
          <Field
            label={t('admin.storeSearch')}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
          />
          {searching ? (
            <AppText variant="caption" color={colors.textSecondary}>
              {t('common.loading')}
            </AppText>
          ) : null}
          {query.trim().length >= 2 && !searching && hits.length === 0 ? (
            <AppText color={colors.textSecondary}>{t('admin.storeNoResults')}</AppText>
          ) : null}
          {hits.map((row) => (
            <Pressable
              key={row.bookId}
              onPress={() => openBook(row)}
              style={[styles.bookRow, { borderColor: colors.border, backgroundColor: colors.surface }]}
            >
              <BookCover uri={row.coverUrl} width={36} height={54} />
              <View style={styles.bookMeta}>
                <AppText>{row.title}</AppText>
                {row.authorName ? (
                  <AppText variant="caption" color={colors.textSecondary}>
                    {row.authorName}
                  </AppText>
                ) : null}
              </View>
            </Pressable>
          ))}
          {query.trim().length < 2 ? (
            <>
              <AppText variant="label" color={colors.textMuted}>
                {t('admin.storeGaps')}
              </AppText>
              {gaps.map((row) => (
                <Pressable
                  key={row.bookId}
                  onPress={() => openBook(row)}
                  style={[styles.row, { borderColor: colors.border, backgroundColor: colors.surface }]}
                >
                  <AppText>{row.title}</AppText>
                  <AppText variant="caption" color={colors.textSecondary}>
                    Amazon {row.hasAmazonTr ? '✓' : '—'} · Kitapyurdu {row.hasKitapyurdu ? '✓' : '—'}
                  </AppText>
                </Pressable>
              ))}
            </>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.screen,
    gap: spacing.md,
  },
  block: {
    gap: spacing.md,
  },
  row: {
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.xs,
  },
  bookRow: {
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bookMeta: {
    flex: 1,
    gap: 2,
  },
  storeCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.sm,
  },
  storeHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
