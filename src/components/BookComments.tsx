import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import {
  createReport,
  deleteComment,
  getComments,
  saveComment,
  toggleCommentLike,
} from '@/src/api/apiService';
import { extractApiErrorMessage } from '@/src/api/client';
import { resolveMediaUrl } from '@/src/api/config';
import { AppText } from '@/src/components/ui';
import { ReportActionSheet, type ReportReasonCode } from '@/src/components/ReportActionSheet';
import type { BookComment } from '@/src/domain/types';
import { useThemeColors } from '@/src/hooks/useThemeColors';
import { radii, spacing, typography } from '@/src/theme';

export function revealScroller(
  scroller: {
    measureInWindow?: (callback: (x: number, y: number, width: number, height: number) => void) => void;
    scrollTo?: (options: { y: number; animated?: boolean }) => void;
    scrollToOffset?: (options: { offset: number; animated?: boolean }) => void;
  } | null,
  pageY: number,
  currentOffset: number,
  animated: boolean,
) {
  scroller?.measureInWindow?.((_x, top) => {
    const next = Math.max(0, currentOffset + pageY - top - 8);
    if (typeof scroller.scrollTo === 'function') {
      scroller.scrollTo({ y: next, animated });
      return;
    }
    scroller.scrollToOffset?.({ offset: next, animated });
  });
}

export function BookComments({
  targetType = 'BOOK',
  targetId,
  viewerUsername,
  enabled,
  onViewerRating,
  onComposerFocus,
  title,
}: {
  targetType?: 'BOOK' | 'AUTHOR';
  targetId: number;
  viewerUsername?: string;
  enabled: boolean;
  onViewerRating?: (rating: number) => void;
  onComposerFocus?: (pageY: number) => void;
  title?: string;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const router = useRouter();
  const [comments, setComments] = useState<BookComment[]>([]);
  const [body, setBody] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [editing, setEditing] = useState(false);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [reportCommentId, setReportCommentId] = useState<number | null>(null);
  const inputRef = useRef<{ focus: () => void } | null>(null);
  const anchorRef = useRef<{
    measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void;
  } | null>(null);

  const reveal = useCallback(() => {
    anchorRef.current?.measureInWindow((_x, pageY) => {
      if (Number.isFinite(pageY)) onComposerFocus?.(pageY);
    });
  }, [onComposerFocus]);

  useEffect(() => {
    if (!composerOpen && !editing) return;
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      requestAnimationFrame(reveal);
    });
    return () => sub.remove();
  }, [composerOpen, editing, reveal]);

  const openComposer = () => {
    setComposerOpen(true);
    setTimeout(() => {
      inputRef.current?.focus();
      reveal();
    }, 50);
  };

  const load = useCallback(async () => {
    try {
      const list = await getComments(targetType, targetId);
      const next = Array.isArray(list) ? list : [];
      setComments(next);
      const mine = next.find(
        (comment) => viewerUsername && comment.username === viewerUsername
      );
      if (targetType === 'BOOK' && (mine?.rating ?? 0) > 0) {
        onViewerRating?.(Number(mine?.rating));
      }
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    }
  }, [onViewerRating, t, targetId, targetType, viewerUsername]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const beginEdit = (comment: BookComment) => {
    setBody(comment.body ?? '');
    setSpoiler(!!comment.spoiler);
    setEditing(true);
    setComposerOpen(true);
    setError(null);
    setTimeout(() => {
      inputRef.current?.focus();
      reveal();
    }, 50);
  };

  const submit = async () => {
    if (!enabled || body.trim().length < 2) return;
    setBusy(true);
    setError(null);
    Keyboard.dismiss();
    try {
      await saveComment({
        targetType,
        targetId,
        body: body.trim(),
        spoiler,
      });
      setEditing(false);
      setBody('');
      setSpoiler(false);
      await load();
    } catch (e) {
      setError(extractApiErrorMessage(e, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

  const canSend = enabled && body.trim().length >= 2 && !busy;

  return (
    <View style={styles.block}>
      <View style={styles.head}>
        <AppText variant="sectionTitle">
          {title
            ? `${title} (${comments.length})`
            : t('comment.count', { count: comments.length })}
        </AppText>
        {enabled ? (
          <Pressable onPress={openComposer} hitSlop={8} style={styles.writeHit}>
            <AppText color={colors.primary}>{t('comment.write')}</AppText>
          </Pressable>
        ) : null}
      </View>
      {error ? <AppText color={colors.danger}>{error}</AppText> : null}
      {enabled && (composerOpen || editing) ? (
        <View
          ref={(node) => {
            anchorRef.current = node as typeof anchorRef.current;
          }}
          style={[
            styles.composer,
            { borderColor: colors.border, backgroundColor: colors.surface },
          ]}
        >
          <TextInput
            ref={(node) => {
              inputRef.current = node as { focus: () => void } | null;
            }}
            value={body}
            onChangeText={setBody}
            placeholder={editing ? t('comment.editPlaceholder') : t('comment.placeholder')}
            placeholderTextColor={colors.textMuted}
            multiline
            scrollEnabled
            onFocus={reveal}
            style={[
              styles.input,
              { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
            ]}
          />
          <Pressable style={styles.checkRow} onPress={() => setSpoiler((value) => !value)}>
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: spoiler ? colors.primary : colors.border,
                  backgroundColor: spoiler ? colors.primary : colors.surface,
                },
              ]}
            >
              {spoiler ? <AppText style={styles.checkMark} color={colors.primaryContrast}>✓</AppText> : null}
            </View>
            <AppText>{t('comment.spoiler')}</AppText>
          </Pressable>
          <View style={styles.composerActions}>
            {editing ? (
              <Pressable
                onPress={() => {
                  setEditing(false);
                  setBody('');
                  setSpoiler(false);
                }}
                style={styles.textAction}
              >
                <AppText variant="caption" color={colors.textSecondary}>
                  {t('common.cancel')}
                </AppText>
              </Pressable>
            ) : null}
            <Pressable
              onPress={submit}
              disabled={!canSend}
              style={[
                styles.send,
                { backgroundColor: colors.primary, opacity: canSend ? 1 : 0.4 },
              ]}
            >
              <AppText color={colors.primaryContrast}>
                {editing ? t('comment.update') : t('comment.save')}
              </AppText>
            </Pressable>
          </View>
        </View>
      ) : null}
      {comments.length === 0 ? (
        <AppText variant="caption" color={colors.textMuted}>
          {t('comment.empty')}
        </AppText>
      ) : (
        comments.map((comment) => {
          const own = viewerUsername != null && comment.username === viewerUsername;
          const hidden = comment.spoiler && !revealed[comment.id] && !own;
          const label = comment.profileName || comment.username || '?';
          const avatar = resolveMediaUrl(comment.avatarUrl);
          return (
            <View
              key={comment.id}
              style={[
                styles.comment,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Pressable
                style={styles.commentHead}
                onPress={() =>
                  comment.username &&
                  router.push({
                    pathname: '/user/[username]',
                    params: { username: comment.username },
                  })
                }
              >
                <View style={[styles.avatar, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
                  {avatar ? (
                    <Image source={{ uri: avatar }} style={styles.avatarImage} contentFit="cover" />
                  ) : (
                    <AppText variant="caption">{label.slice(0, 1).toUpperCase()}</AppText>
                  )}
                </View>
                <View style={styles.commentMeta}>
                  <AppText numberOfLines={1}>{comment.username || label}</AppText>
                  {(comment.rating ?? 0) > 0 ? (
                    <AppText variant="caption" color={colors.accent}>
                      {t('discover.ratingValue', { rating: comment.rating })}
                    </AppText>
                  ) : null}
                </View>
              </Pressable>
              {hidden ? (
                <Pressable
                  onPress={() => setRevealed((prev) => ({ ...prev, [comment.id]: true }))}
                  style={[styles.spoilerBox, { borderColor: colors.border }]}
                >
                  <AppText color={colors.textSecondary}>
                    {t('comment.spoiler')}
                  </AppText>
                  <AppText color={colors.primary}>{t('comment.reveal')}</AppText>
                </Pressable>
              ) : (
                <AppText style={styles.body}>{comment.body}</AppText>
              )}
              <View style={styles.commentFoot}>
                {enabled && !own ? (
                  <Pressable
                    onPress={async () => {
                      setError(null);
                      try {
                        const next = await toggleCommentLike(comment.id);
                        setComments((prev) =>
                          prev.map((item) => (item.id === next.id ? next : item))
                        );
                      } catch (e) {
                        setError(extractApiErrorMessage(e, t('common.error')));
                      }
                    }}
                    style={[
                      styles.likePill,
                      {
                        borderColor: comment.likedByMe ? colors.accent : colors.border,
                        backgroundColor: colors.surfaceElevated,
                      },
                    ]}
                  >
                    <AppText variant="caption" color={comment.likedByMe ? colors.accent : colors.textSecondary}>
                      {comment.likedByMe ? '♥' : '♡'} {comment.likeCount ?? 0}
                    </AppText>
                  </Pressable>
                ) : (
                  <View style={[styles.likePill, { borderColor: colors.border }]}>
                    <AppText variant="caption" color={colors.textMuted}>
                      ♡ {comment.likeCount ?? 0}
                    </AppText>
                  </View>
                )}
                {enabled && !own ? (
                  <Pressable
                    onPress={() => setReportCommentId(comment.id)}
                    style={styles.textAction}
                  >
                    <AppText variant="caption" color={colors.textSecondary}>
                      {t('report.reportComment')}
                    </AppText>
                  </Pressable>
                ) : null}
                {own ? (
                  <View style={styles.ownActions}>
                    <Pressable onPress={() => beginEdit(comment)} style={styles.textAction}>
                      <AppText variant="caption" color={colors.primary}>
                        {t('comment.edit')}
                      </AppText>
                    </Pressable>
                    <Pressable
                      onPress={async () => {
                        setError(null);
                        try {
                          await deleteComment(comment.id);
                          if (editing) {
                            setBody('');
                            setSpoiler(false);
                            setEditing(false);
                          }
                          await load();
                        } catch (e) {
                          setError(extractApiErrorMessage(e, t('common.error')));
                        }
                      }}
                      style={styles.textAction}
                    >
                      <AppText variant="caption" color={colors.danger}>
                        {t('comment.delete')}
                      </AppText>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })
      )}
      <ReportActionSheet
        visible={reportCommentId != null}
        title={t('report.reportComment')}
        onClose={() => setReportCommentId(null)}
        onSelectReason={async (reason: ReportReasonCode) => {
          if (reportCommentId == null) return;
          const id = reportCommentId;
          setReportCommentId(null);
          setError(null);
          try {
            await createReport({
              targetType: 'COMMENT',
              targetId: id,
              reason,
            });
          } catch (e) {
            setError(extractApiErrorMessage(e, t('common.error')));
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  writeHit: {
    minHeight: 44,
    justifyContent: 'center',
  },
  composer: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  input: {
    minHeight: 96,
    maxHeight: 180,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.s12,
    fontSize: typography.body.fontSize,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    fontSize: 14,
    lineHeight: 16,
  },
  composerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  textAction: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  send: {
    minHeight: 40,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  comment: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  commentHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 36,
    height: 36,
  },
  commentMeta: {
    flex: 1,
    gap: 2,
  },
  body: {
    lineHeight: 22,
  },
  spoilerBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  commentFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  likePill: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    minHeight: 32,
    justifyContent: 'center',
  },
  ownActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  accessory: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'flex-end',
  },
});
