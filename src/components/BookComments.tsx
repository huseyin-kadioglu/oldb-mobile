import { useCallback, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  deleteComment,
  getComments,
  saveComment,
  toggleCommentLike,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { AppText } from '@/src/components/ui';
import type { BookComment } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing, typography } from '@/src/theme';

export function BookComments({
  bookId,
  viewerUsername,
  enabled,
  onViewerRating,
}: {
  bookId: number;
  viewerUsername?: string;
  enabled: boolean;
  onViewerRating?: (rating: number) => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const [comments, setComments] = useState<BookComment[]>([]);
  const [body, setBody] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [editing, setEditing] = useState(false);
  const [composer, setComposer] = useState(false);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await getComments('BOOK', bookId);
      const next = Array.isArray(list) ? list : [];
      setComments(next);
      const mine = next.find(
        (comment) => viewerUsername && comment.username === viewerUsername
      );
      if ((mine?.rating ?? 0) > 0) onViewerRating?.(Number(mine?.rating));
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    }
  }, [bookId, onViewerRating, t, viewerUsername]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const mine = comments.find(
    (comment) => viewerUsername && comment.username === viewerUsername
  );

  const openComposer = (comment?: BookComment) => {
    setBody(comment?.body ?? '');
    setSpoiler(!!comment?.spoiler);
    setEditing(!!comment);
    setComposer(true);
  };

  const submit = async () => {
    if (!enabled || body.trim().length < 2) return;
    setBusy(true);
    setError(null);
    Keyboard.dismiss();
    try {
      await saveComment({
        targetType: 'BOOK',
        targetId: bookId,
        body: body.trim(),
        spoiler,
      });
      setEditing(false);
      setBody('');
      setSpoiler(false);
      setComposer(false);
      await load();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.block}>
      <AppText variant="sectionTitle">{t('comment.title')}</AppText>
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}
      {enabled ? (
        <Pressable onPress={() => openComposer(mine)}>
          <AppText variant="caption" color={colors.primary}>
            {mine ? t('comment.edit') : t('comment.write')}
          </AppText>
        </Pressable>
      ) : null}
      {comments.length === 0 ? (
        <AppText variant="caption" color={colors.textMuted}>
          {t('comment.empty')}
        </AppText>
      ) : (
        comments.map((comment) => {
          const own = viewerUsername != null && comment.username === viewerUsername;
          const hidden = comment.spoiler && !revealed[comment.id] && !own;
          return (
            <View key={comment.id} style={styles.block}>
              <Pressable
                onPress={() =>
                  comment.username &&
                  router.push({
                    pathname: '/user/[username]',
                    params: { username: comment.username },
                  })
                }
              >
                <AppText variant="caption" color={colors.textSecondary}>
                  {comment.profileName || comment.username}
                  {(comment.rating ?? 0) > 0
                    ? ` · ${t('discover.ratingValue', { rating: comment.rating })}`
                    : ''}
                </AppText>
              </Pressable>
              {hidden ? (
                <Pressable onPress={() => setRevealed((prev) => ({ ...prev, [comment.id]: true }))}>
                  <AppText color={colors.accent}>
                    {t('comment.spoiler')} · {t('comment.reveal')}
                  </AppText>
                </Pressable>
              ) : (
                <AppText>{comment.body}</AppText>
              )}
              <View style={styles.row}>
                {enabled ? (
                  <Pressable
                    onPress={async () => {
                      const next = await toggleCommentLike(comment.id);
                      setComments((prev) =>
                        prev.map((item) => (item.id === next.id ? next : item))
                      );
                    }}
                  >
                    <AppText variant="caption" color={comment.likedByMe ? colors.accent : colors.textMuted}>
                      {t('comment.like')} {comment.likeCount ?? 0}
                    </AppText>
                  </Pressable>
                ) : null}
                {own ? (
                  <>
                    <Pressable onPress={() => openComposer(comment)}>
                      <AppText variant="caption" color={colors.primary}>
                        {t('comment.edit')}
                      </AppText>
                    </Pressable>
                    <Pressable
                      onPress={async () => {
                        await deleteComment(comment.id);
                        if (mine?.id === comment.id) {
                          setBody('');
                          setSpoiler(false);
                          setEditing(false);
                        }
                        load();
                      }}
                    >
                      <AppText variant="caption" color={colors.danger}>
                        {t('comment.delete')}
                      </AppText>
                    </Pressable>
                  </>
                ) : null}
              </View>
            </View>
          );
        })
      )}

      <Modal
        visible={composer}
        transparent
        animationType="slide"
        onRequestClose={() => {
          Keyboard.dismiss();
          setComposer(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.overlay}
        >
          <Pressable
            style={[styles.backdrop, { backgroundColor: colors.overlay }]}
            onPress={Keyboard.dismiss}
          />
          <View
            style={[
              styles.sheet,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <View style={styles.headerRow}>
              <AppText variant="sectionTitle">
                {editing ? t('comment.edit') : t('comment.write')}
              </AppText>
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  setComposer(false);
                }}
              >
                <AppText variant="caption" color={colors.textSecondary}>
                  {t('common.cancel')}
                </AppText>
              </Pressable>
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              contentContainerStyle={styles.composer}
            >
              <TextInput
                value={body}
                onChangeText={setBody}
                placeholder={editing ? t('comment.editPlaceholder') : t('comment.placeholder')}
                placeholderTextColor={colors.textMuted}
                multiline
                style={[
                  styles.input,
                  { borderColor: colors.border, color: colors.text },
                ]}
              />
              <View style={styles.row}>
                <AppText variant="caption">{t('comment.spoiler')}</AppText>
                <Switch
                  value={spoiler}
                  onValueChange={setSpoiler}
                  trackColor={{ true: colors.accent, false: colors.border }}
                />
              </View>
              <View style={styles.row}>
                <Pressable onPress={Keyboard.dismiss} style={styles.action}>
                  <AppText variant="caption" color={colors.textSecondary}>
                    {t('common.done')}
                  </AppText>
                </Pressable>
                <Pressable onPress={submit} disabled={busy} style={styles.action}>
                  <AppText variant="caption" color={colors.primary}>
                    {editing ? t('comment.update') : t('comment.save')}
                  </AppText>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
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
    maxHeight: '70%',
  },
  composer: {
    gap: spacing.s12,
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    minHeight: 120,
    maxHeight: 220,
    padding: spacing.s12,
    fontSize: typography.body.fontSize,
    textAlignVertical: 'top',
  },
  action: {
    minHeight: 44,
    justifyContent: 'center',
  },
});
