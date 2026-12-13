import { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useTranslation } from 'react-i18next';

import { getReadBooks, saveFeaturedBooks } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, BookCover, EmptyState, LoadingBlock, PrimaryButton } from '@/src/components/ui';
import type { FeaturedBook } from '@/src/domain/types';
import { useReduceMotion } from '@/src/hooks/useReduceMotion';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { palette, radii, spacing, typography } from '@/src/theme';

const MAX_BOOKS = 4;

export function FeaturedBooksSheet({
  visible,
  selected,
  onClose,
  onSaved,
}: {
  visible: boolean;
  selected: FeaturedBook[];
  onClose: () => void;
  onSaved: (books: FeaturedBook[]) => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const cover = Math.floor((width - spacing.screen * 2 - spacing.sm * 2) / 3);
  const [query, setQuery] = useState('');
  const [books, setBooks] = useState<FeaturedBook[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setPicked(selected.map((book) => book.id));
    setQuery('');
    setError(null);
  }, [selected, visible]);

  useEffect(() => {
    if (!visible) return;
    const handle = setTimeout(() => {
      setLoading(true);
      getReadBooks(query)
        .then((next) => setBooks(Array.isArray(next) ? next : []))
        .catch((e) => setError(extractApiErrorMessage(e, t('common.error'))))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, t, visible]);

  const byId = useMemo(() => {
    const map = new Map<number, FeaturedBook>();
    for (const book of books) map.set(book.id, book);
    for (const book of selected) map.set(book.id, book);
    return map;
  }, [books, selected]);

  const toggle = (id: number) => {
    const index = picked.indexOf(id);
    if (index >= 0) {
      setError(null);
      setPicked(picked.filter((item) => item !== id));
      return;
    }
    if (picked.length >= MAX_BOOKS) {
      setError(t('profile.featuredLimit'));
      return;
    }
    setError(null);
    setPicked([...picked, id]);
  };

  const moveEarlier = (id: number) => {
    setPicked((current) => {
      const index = current.indexOf(id);
      if (index <= 0) return current;
      const next = [...current];
      const previous = next[index - 1];
      next[index - 1] = id;
      next[index] = previous;
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const saved = await saveFeaturedBooks(picked);
      onSaved(Array.isArray(saved) ? saved : []);
      onClose();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={onClose}>
        <Pressable
          onPress={() => undefined}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom, spacing.md),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.head}>
            <AppText variant="sectionTitle">{t('profile.favoriteBooks')}</AppText>
            <AppText variant="caption" color={colors.accent}>
              {t('profile.featuredCount', { count: picked.length, max: MAX_BOOKS })}
            </AppText>
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('profile.featuredSearch')}
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            style={[
              styles.search,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
            ]}
          />
          {error ? <AppText color={colors.danger}>{error}</AppText> : null}
          {loading && books.length === 0 ? (
            <LoadingBlock />
          ) : books.length === 0 ? (
            <EmptyState message={query.trim() ? t('discover.empty') : t('profile.featuredEmpty')} />
          ) : (
            <ScrollView
              style={{ maxHeight: height * 0.52 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.grid}>
              {books.map((book) => {
                const order = picked.indexOf(book.id);
                const chosen = order >= 0;
                return (
                  <Pressable
                    key={book.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: chosen }}
                    onPress={() => toggle(book.id)}
                    style={({ pressed }) => [
                      styles.cell,
                      { width: cover, transform: [{ scale: pressed && !reduceMotion ? 0.97 : 1 }] },
                    ]}
                  >
                    <View
                      style={[
                        styles.coverWrap,
                        chosen
                          ? { borderColor: colors.accent, borderWidth: 2 }
                          : { borderColor: 'transparent', borderWidth: 2 },
                      ]}
                    >
                      <BookCover uri={book.coverUrl} width={cover - 4} height={Math.round((cover - 4) * 1.5)} />
                      {chosen ? (
                        <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                          <AppText style={styles.badgeText} color={palette.darkBrown}>
                            {order + 1}
                          </AppText>
                        </View>
                      ) : null}
                      {chosen && order > 0 ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('profile.moveEarlier')}
                          onPress={() => moveEarlier(book.id)}
                          hitSlop={8}
                          style={[styles.orderButton, { backgroundColor: colors.surface }]}
                        >
                          <FontAwesome name="chevron-up" size={11} color={colors.accent} />
                        </Pressable>
                      ) : null}
                    </View>
                    <AppText variant="caption" numberOfLines={1}>{book.title}</AppText>
                    {book.authorName ? (
                      <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                        {book.authorName}
                      </AppText>
                    ) : null}
                  </Pressable>
                );
              })}
              </View>
            </ScrollView>
          )}
          <PrimaryButton label={t('common.save')} onPress={save} loading={saving} />
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  search: {
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    fontSize: typography.body.fontSize,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  cell: {
    gap: 2,
  },
  coverWrap: {
    borderRadius: radii.sm,
  },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 14,
    fontFamily: 'Georgia',
  },
  orderButton: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
