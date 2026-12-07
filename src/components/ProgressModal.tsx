import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createUserActivity } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, BookCover, PrimaryButton } from '@/src/components/ui';
import { BookActivityStatus } from '@/src/domain/statuses';
import { readingBookId, type ContinueReadingBook } from '@/src/domain/types';
import { useReduceMotion } from '@/src/hooks/useReduceMotion';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing, typography } from '@/src/theme';

type Props = {
  visible: boolean;
  book: ContinueReadingBook | null;
  completed?: boolean;
  onClose: () => void;
  onSaved: () => void;
};

function clampPage(value: number, pageCount?: number | null): number {
  const next = Math.round(value);
  if (!Number.isFinite(next) || next < 0) return 0;
  if (pageCount != null && pageCount > 0) return Math.min(pageCount, next);
  return Math.min(next, 99999);
}

function PageSlider({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (page: number) => void;
}) {
  const colors = useThemeColors();
  const width = useRef(1);
  const originX = useRef(0);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  const setFromPageX = (pageX: number) => {
    const ratio = Math.min(1, Math.max(0, (pageX - originX.current) / width.current));
    changeRef.current(Math.round(ratio * max));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => setFromPageX(event.nativeEvent.pageX),
      onPanResponderMove: (event) => setFromPageX(event.nativeEvent.pageX),
    })
  ).current;

  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;

  return (
    <View
      style={styles.sliderHit}
      onLayout={(event) => {
        width.current = Math.max(1, event.nativeEvent.layout.width);
        const node = event.target as unknown as {
          measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
        };
        node.measureInWindow?.((x, _y, measured) => {
          originX.current = x;
          if (measured > 0) width.current = measured;
        });
      }}
      {...pan.panHandlers}
    >
      <View style={[styles.sliderTrack, { backgroundColor: colors.border }]}>
        <View
          style={[
            styles.sliderFill,
            { width: `${ratio * 100}%`, backgroundColor: colors.progress },
          ]}
        />
        <View
          style={[
            styles.sliderThumb,
            {
              backgroundColor: colors.progress,
              left: `${ratio * 100}%`,
            },
          ]}
        />
      </View>
    </View>
  );
}

export function ProgressModal({ visible, book, completed, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);

  useEffect(() => {
    if (visible && book) {
      const next = clampPage(book.currentPage ?? 0, book.pageCount);
      setPage(next);
      setDraft(String(next));
      setError(null);
      setConfirming(false);
      setRatingOpen(false);
    }
  }, [visible, book]);

  if (!book) return null;

  const pageCount = book.pageCount ?? null;
  const hasTotal = pageCount != null && pageCount > 0;
  const percent = hasTotal ? Math.round((page / pageCount) * 100) : 0;
  const remaining = hasTotal ? Math.max(0, pageCount - page) : 0;
  const atEnd = hasTotal && page >= pageCount;

  const applyPage = (next: number) => {
    const clamped = clampPage(next, pageCount);
    setPage(clamped);
    setDraft(String(clamped));
    if (!(hasTotal && clamped >= pageCount)) setConfirming(false);
  };

  const onDraft = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    if (!digits) {
      setDraft('');
      setPage(0);
      setConfirming(false);
      return;
    }
    const clamped = clampPage(Number(digits), pageCount);
    setPage(clamped);
    setDraft(hasTotal && Number(digits) > pageCount ? String(clamped) : digits);
    if (!(hasTotal && clamped >= pageCount)) setConfirming(false);
  };

  const persist = async (markRead: boolean, rating?: number) => {
    const current = clampPage(draft === '' ? page : Number(draft), pageCount);
    setSaving(true);
    setError(null);
    Keyboard.dismiss();
    try {
      const bookId = readingBookId(book);
      if (bookId == null) {
        setError(t('common.error'));
        return;
      }
      await createUserActivity({
        bookId,
        authorId: book.authorId,
        status: markRead ? BookActivityStatus.READ : BookActivityStatus.READLIST,
        currentPage: current,
        ...(markRead && !completed
          ? { readDate: new Date().toISOString().slice(0, 10) }
          : {}),
        ...(rating != null ? { rating } : {}),
      });
      onSaved();
      if (markRead && !completed && rating == null) {
        setConfirming(false);
        setRatingOpen(true);
        return;
      }
      onClose();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setSaving(false);
    }
  };

  const save = () => {
    if (draft !== '' && !Number.isFinite(Number(draft))) {
      setError(t('progress.invalidPage'));
      return;
    }
    if (atEnd && !completed && !ratingOpen) {
      setConfirming(true);
      return;
    }
    persist(!!completed);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
          onPress={() => {
            Keyboard.dismiss();
            onClose();
          }}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom, spacing.md),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <AppText variant="sectionTitle">{t('progress.title')}</AppText>
          <View style={styles.identity}>
            <BookCover uri={book.coverUrl} width={40} height={60} />
            <View style={styles.identityText}>
              <AppText numberOfLines={2}>{book.title}</AppText>
              {book.authorName ? (
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                  {book.authorName}
                </AppText>
              ) : null}
            </View>
          </View>

          {ratingOpen ? (
            <View style={styles.block}>
              <AppText color={colors.textSecondary}>{t('book.yourRating')}</AppText>
              <View style={styles.stars}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <Pressable
                    key={value}
                    style={styles.starHit}
                    onPress={() => persist(true, value)}
                  >
                    <AppText style={styles.star} color={colors.textMuted}>★</AppText>
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={onClose} style={styles.textHit}>
                <AppText color={colors.primary}>{t('progress.rateLater')}</AppText>
              </Pressable>
            </View>
          ) : confirming ? (
            <View style={styles.block}>
              <AppText variant="sectionTitle">{t('progress.finishTitle')}</AppText>
              <AppText color={colors.textSecondary}>
                {t('progress.finishBody', { title: book.title ?? '' })}
              </AppText>
              <PrimaryButton
                label={t('progress.finishYes')}
                onPress={() => persist(true)}
                loading={saving}
              />
              <Pressable onPress={() => persist(false)} style={styles.textHit} disabled={saving}>
                <AppText color={colors.textSecondary}>{t('progress.finishNo')}</AppText>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => applyPage(page - 1)}
                  style={[styles.step, { borderColor: colors.border }]}
                  accessibilityLabel={t('progress.decrease')}
                >
                  <AppText>{t('progress.minus')}</AppText>
                </Pressable>
                <View style={styles.pageField}>
                  <TextInput
                    value={draft}
                    onChangeText={onDraft}
                    keyboardType="number-pad"
                    selectTextOnFocus
                    style={[styles.pageInput, { color: colors.text, borderColor: colors.border }]}
                  />
                  {hasTotal ? (
                    <AppText variant="caption" color={colors.textSecondary}>
                      / {pageCount}
                    </AppText>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => applyPage(page + 1)}
                  style={[styles.step, { borderColor: colors.border }]}
                  accessibilityLabel={t('progress.increase')}
                >
                  <AppText>{t('progress.plus')}</AppText>
                </Pressable>
              </View>

              {hasTotal ? (
                <>
                  <PageSlider value={page} max={pageCount} onChange={applyPage} />
                  <AppText variant="caption" color={colors.textSecondary}>
                    {t('progress.remaining', { count: remaining })}
                    {' · '}
                    {t('home.percent', { value: percent })}
                  </AppText>
                </>
              ) : null}

              {error ? (
                <AppText variant="bodySmall" color={colors.danger}>
                  {error}
                </AppText>
              ) : null}
              <PrimaryButton label={t('progress.save')} onPress={save} loading={saving} />
            </>
          )}
          {ratingOpen && error ? (
            <AppText variant="bodySmall" color={colors.danger}>{error}</AppText>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.s12,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
  identity: {
    flexDirection: 'row',
    gap: spacing.s12,
    alignItems: 'center',
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  block: {
    gap: spacing.sm,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  step: {
    width: 44,
    height: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pageInput: {
    minWidth: 72,
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    textAlign: 'center',
    fontSize: typography.sectionTitle.fontSize,
    fontFamily: typography.sectionTitle.fontFamily,
    paddingHorizontal: spacing.sm,
  },
  sliderHit: {
    height: 44,
    justifyContent: 'center',
  },
  sliderTrack: {
    height: 4,
    borderRadius: 999,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderFill: {
    height: '100%',
    borderRadius: 999,
  },
  sliderThumb: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    marginLeft: -9,
  },
  stars: {
    flexDirection: 'row',
  },
  starHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: {
    fontSize: 28,
    lineHeight: 32,
  },
  textHit: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
