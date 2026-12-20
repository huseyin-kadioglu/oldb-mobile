import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  deleteCatalogStoreLink,
  getStoreLinkGaps,
  listCatalogStoreLinks,
  upsertCatalogStoreLink,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, Field, PrimaryButton, SecondaryButton } from '@/src/components/ui';
import type { BookStoreLink } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { spacing } from '@/src/theme';

type GapRow = {
  bookId: number;
  title?: string;
  isbn?: string | null;
  hasAmazonTr?: boolean;
  hasKitapyurdu?: boolean;
};

export default function AdminStoreLinksScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [gaps, setGaps] = useState<GapRow[]>([]);
  const [selected, setSelected] = useState<GapRow | null>(null);
  const [links, setLinks] = useState<BookStoreLink[]>([]);
  const [amazonUrl, setAmazonUrl] = useState('');
  const [kyUrl, setKyUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await getStoreLinkGaps('ANY', 40);
      setGaps((data.items ?? []) as GapRow[]);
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

  const openBook = async (row: GapRow) => {
    setSelected(row);
    setAmazonUrl('');
    setKyUrl('');
    try {
      const data = await listCatalogStoreLinks(row.bookId);
      setLinks(data.links ?? []);
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    }
  };

  const searchUrl = (store: 'AMAZON_TR' | 'KITAPYURDU', title?: string) => {
    const q = encodeURIComponent(title || '');
    return store === 'AMAZON_TR'
      ? `https://www.amazon.com.tr/s?k=${q}`
      : `https://www.kitapyurdu.com/index.php?route=product/search&filter_name=${q}`;
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <AppText color={colors.textSecondary}>{t('admin.storeHint')}</AppText>
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}
      {selected ? (
        <View style={styles.block}>
          <AppText variant="sectionTitle">{selected.title}</AppText>
          {selected.isbn ? (
            <AppText variant="caption" color={colors.textSecondary}>
              ISBN {selected.isbn}
            </AppText>
          ) : (
            <AppText variant="caption" color={colors.textMuted}>
              {t('admin.isbnUnknown')}
            </AppText>
          )}
          <SecondaryButton
            label={t('admin.searchAmazon')}
            onPress={() => Linking.openURL(searchUrl('AMAZON_TR', selected.title))}
          />
          <SecondaryButton
            label={t('admin.searchKitapyurdu')}
            onPress={() => Linking.openURL(searchUrl('KITAPYURDU', selected.title))}
          />
          <Field
            label="Amazon TR URL"
            value={amazonUrl}
            onChangeText={setAmazonUrl}
            autoCapitalize="none"
          />
          <PrimaryButton
            label={t('admin.saveAmazon')}
            onPress={async () => {
              try {
                await upsertCatalogStoreLink(selected.bookId, {
                  storeCode: 'AMAZON_TR',
                  productUrl: amazonUrl.trim(),
                  isbn: selected.isbn,
                  active: true,
                });
                await openBook(selected);
              } catch (e) {
                setError(extractApiErrorMessage(e, t('common.error')));
              }
            }}
            disabled={!amazonUrl.trim()}
          />
          <Field
            label="Kitapyurdu URL"
            value={kyUrl}
            onChangeText={setKyUrl}
            autoCapitalize="none"
          />
          <PrimaryButton
            label={t('admin.saveKitapyurdu')}
            onPress={async () => {
              try {
                await upsertCatalogStoreLink(selected.bookId, {
                  storeCode: 'KITAPYURDU',
                  productUrl: kyUrl.trim(),
                  isbn: selected.isbn,
                  active: true,
                });
                await openBook(selected);
              } catch (e) {
                setError(extractApiErrorMessage(e, t('common.error')));
              }
            }}
            disabled={!kyUrl.trim()}
          />
          {links.map((link) => (
            <View key={String(link.id)} style={[styles.row, { borderColor: colors.border }]}>
              <AppText>
                {link.storeName || link.storeCode}: {link.productUrl}
              </AppText>
              {link.asin || link.isbn ? (
                <AppText variant="caption" color={colors.textSecondary}>
                  {[link.asin ? `ASIN ${link.asin}` : null, link.isbn ? `ISBN ${link.isbn}` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </AppText>
              ) : null}
              {link.id ? (
                <SecondaryButton
                  label={t('admin.removeLink')}
                  onPress={async () => {
                    await deleteCatalogStoreLink(link.id!);
                    await openBook(selected);
                  }}
                />
              ) : null}
            </View>
          ))}
          <SecondaryButton label={t('admin.backToGaps')} onPress={() => setSelected(null)} />
        </View>
      ) : (
        gaps.map((row) => (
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
        ))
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
});
