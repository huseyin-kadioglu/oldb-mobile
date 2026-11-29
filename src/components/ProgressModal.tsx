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

import { createUserActivity } from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText, BookCover, PrimaryButton } from '@/src/components/ui';
import { BookActivityStatus } from '@/src/domain/statuses';
import { readingBookId, type ContinueReadingBook } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing, typography } from '@/src/theme';

type Props = {
  visible: boolean;
  book: ContinueReadingBook | null;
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
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  const setFromX = (x: number) => {
    const ratio = Math.min(1, Math.max(0, x / width.current));
    changeRef.current(Math.round(ratio * max));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (event) => setFromX(event.nativeEvent.locationX),
      onPanResponderMove: (event) => setFromX(event.nativeEvent.locationX),
    })
  ).current;

  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;

  return (
    <View
      style={styles.sliderHit}
      onLayout={(event) => {
        width.current = Math.max(1, event.nativeEvent.layout.width);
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
      </View>
    </View>
  );
}

export function ProgressModal({ visible, book, onClose, onSaved }: Props) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const [page, setPage] = useState(0);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && book) {
      const next = clampPage(book.currentPage ?? 0, book.pageCount);
      setPage(next);
      setDraft(String(next));
      setTyping(false);
      setError(null);
    }
  }, [visible, book]);

  if (!book) return null;

  const pageCount = book.pageCount ?? null;
  const hasTotal = pageCount != null && pageCount > 0;
  const percent = hasTotal ? Math.round((page / pageCount) * 100) : 0;
  const remaining = hasTotal ? Math.max(0, pageCount - page) : 0;

  const commitDraft = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(page));
      setTyping(false);
      return;
    }
    const next = clampPage(parsed, pageCount);
    setPage(next);
    setDraft(String(next));
    setTyping(false);
    Keyboard.dismiss();
  };

  const step = (delta: number) => {
    Keyboard.dismiss();
    setTyping(false);
    setPage((current) => {
      const next = clampPage(current + delta, pageCount);
      setDraft(String(next));
      return next;
    });
  };

  const save = async () => {
    const parsed = typing ? Number(draft) : page;
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError(t('progress.invalidPage'));
      return;
    }
    const current = clampPage(parsed, pageCount);
    const shouldFinish = hasTotal && current >= pageCount;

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
        status: shouldFinish ? BookActivityStatus.READ : BookActivityStatus.READLIST,
        currentPage: shouldFinish ? pageCount ?? current : current,
        ...(shouldFinish
          ? { readDate: new Date().toISOString().slice(0, 10) }
          : {}),
      });
      onSaved();
      onClose();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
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
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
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

          <View style={styles.stepper}>
            <Pressable
              onPress={() => step(-1)}
              style={[styles.step, { borderColor: colors.border }]}
              accessibilityLabel={t('progress.decrease')}
            >
              <AppText>{t('progress.minus')}</AppText>
            </Pressable>
            {typing ? (
              <TextInput
                value={draft}
                onChangeText={setDraft}
                keyboardType="number-pad"
                autoFocus
                onBlur={commitDraft}
                onSubmitEditing={commitDraft}
                style={[styles.pageInput, { color: colors.text, borderColor: colors.border }]}
              />
            ) : (
              <Pressable
                onPress={() => {
                  setDraft(String(page));
                  setTyping(true);
                }}
                style={styles.pageHit}
              >
                <AppText variant="sectionTitle">{page}</AppText>
              </Pressable>
            )}
            <Pressable
              onPress={() => step(1)}
              style={[styles.step, { borderColor: colors.border }]}
              accessibilityLabel={t('progress.increase')}
            >
              <AppText>{t('progress.plus')}</AppText>
            </Pressable>
          </View>

          {hasTotal ? (
            <>
              <PageSlider
                value={page}
                max={pageCount}
                onChange={(next) => {
                  const clamped = clampPage(next, pageCount);
                  setPage(clamped);
                  setDraft(String(clamped));
                  setTyping(false);
                }}
              />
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
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.s12,
  },
  identity: {
    flexDirection: 'row',
    gap: spacing.s12,
    alignItems: 'center',
  },
  identityText: {
    flex: 1,
    gap: spacing.xs,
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
    borderWidth: 1,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageHit: {
    minWidth: 72,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageInput: {
    minWidth: 72,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: radii.md,
    textAlign: 'center',
    fontSize: typography.sectionTitle.fontSize,
    fontFamily: typography.sectionTitle.fontFamily,
  },
  sliderHit: {
    height: 32,
    justifyContent: 'center',
  },
  sliderTrack: {
    height: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  sliderFill: {
    height: '100%',
  },
});
