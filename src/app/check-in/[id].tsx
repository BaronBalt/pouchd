import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { CheckInActions } from '@/components/checkin-actions';
import { CheckInLocation } from '@/components/checkin-location';
import { HeaderMenuButton } from '@/components/header-menu-button';
import { MentionSuggestions } from '@/components/mention-suggestions';
import { MentionText } from '@/components/mention-text';
import { PouchBadge } from '@/components/pouch-badge';
import { QueryState } from '@/components/query-state';
import { RatingStars } from '@/components/rating-stars';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ViewableImage } from '@/components/viewable-image';
import { Spacing } from '@/constants/theme';
import {
  COMMENT_MAX_LENGTH,
  invalidateQueries,
  repo,
  useQuery,
  type CheckIn,
  type Comment,
} from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useMentionInput } from '@/hooks/use-mention-input';
import { useOpenProfile } from '@/hooks/use-open-profile';
import { useTheme } from '@/hooks/use-theme';
import { formatRelative, useI18n, type I18nT } from '@/i18n';
import { productSubtitle } from '@/lib/product-text';
import { showActions } from '@/lib/actions';
import { confirmDestructive, notify } from '@/lib/confirm';
import { blockWithConfirm, openReport } from '@/lib/moderation';

/** One check-in on its own page: details, likes and the comment thread. */
export default function CheckInDetailScreen() {
  // focus=comment: opened from a comment button, so the keyboard comes up right away.
  const { id, focus } = useLocalSearchParams<{ id: string; focus?: string }>();
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { profile: me } = useAuth();

  const checkIn = useQuery(`checkin:${id}`, () => repo.getCheckIn(id));
  const comments = useQuery(`comments:${id}`, () => repo.listComments(id));

  const list = useRef<FlatList<Comment>>(null);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const { text, setText, inputProps, mentionQuery, pick } = useMentionInput();
  const [replyingTo, setReplyingTo] = useState<Comment | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);

  const c = checkIn.data;
  if (!c) {
    return (
      <ThemedView style={styles.flex}>
        <QueryState
          loading={checkIn.loading}
          error={checkIn.error}
          empty
          emptyText={t('checkInDetail.notFound')}
          onRetry={checkIn.refetch}
        />
      </ThemedView>
    );
  }

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(false);
    try {
      await repo.addComment(id, body, replyingTo?.id);
      setText('');
      const wasReply = !!replyingTo;
      setReplyingTo(null);
      invalidateQueries();
      // A new top comment lands at the end; a reply stays in its thread, already in view.
      if (!wasReply) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 300);
    } catch {
      setError(true);
    } finally {
      setSending(false);
    }
  }

  function confirmDelete(comment: Comment) {
    const remove = async () => {
      await repo.deleteComment(comment.id).catch(() => {});
      invalidateQueries();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(t('checkInDetail.deleteTitle'))) remove();
      return;
    }
    Alert.alert(t('checkInDetail.deleteTitle'), comment.body, [
      { text: t('checkInDetail.cancel'), style: 'cancel' },
      { text: t('checkInDetail.delete'), style: 'destructive', onPress: remove },
    ]);
  }

  /** "Reply": answers in the comment's thread, starting with an @mention of its author. */
  function reply(comment: Comment) {
    setReplyingTo(comment);
    if (comment.user.id !== me?.id) {
      const mention = `@${comment.user.username} `;
      if (!text.startsWith(mention)) setText(mention + text);
    }
    input.current?.focus();
  }

  /** Long press on a comment: delete (yours, or any on your check-in) and/or report. */
  function commentMenu(comment: Comment) {
    const mine = comment.user.id === me?.id;
    const canDelete = mine || c!.user.id === me?.id;
    showActions(
      [
        ...(canDelete
          ? [
              {
                label: t('checkInDetail.delete'),
                destructive: true,
                onPress: () => confirmDelete(comment),
              },
            ]
          : []),
        ...(!mine
          ? [{ label: t('report.comment'), onPress: () => openReport('comment', comment.id) }]
          : []),
      ],
      t('checkInDetail.cancel'),
    );
  }

  const isMine = c.user.id === me?.id;

  async function deleteCheckIn() {
    const ok = await confirmDestructive(
      t('checkInDetail.deleteCheckInTitle'),
      t('checkInDetail.deleteCheckInBody'),
      t('checkInDetail.delete'),
      t('checkInDetail.cancel'),
    );
    if (!ok) return;
    try {
      await repo.deleteCheckIn(c!.id);
      invalidateQueries();
      router.back();
    } catch {
      notify(t('checkInDetail.deleteError'));
    }
  }

  /** Header "…": delete your own check-in, or report someone else's / block its author. */
  function checkInMenu() {
    if (isMine) {
      showActions(
        [
          {
            label: t('checkInDetail.editCheckIn'),
            onPress: () => router.push({ pathname: '/check-in/edit/[id]', params: { id } }),
          },
          { label: t('checkInDetail.deleteCheckIn'), destructive: true, onPress: deleteCheckIn },
        ],
        t('checkInDetail.cancel'),
      );
      return;
    }
    showActions(
      [
        { label: t('report.checkin'), onPress: () => openReport('checkin', c!.id) },
        {
          label: `${t('block.action')} ${c!.user.displayName}`,
          destructive: true,
          onPress: async () => {
            if (await blockWithConfirm(t, c!.user)) router.back();
          },
        },
      ],
      t('checkInDetail.cancel'),
    );
  }

  const canSend = !!text.trim() && !sending;

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen
        options={{
          headerRight: () => <HeaderMenuButton onPress={checkInMenu} />,
        }}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        // The iOS header floats over the content (glass), so the screen starts at the top
        // edge and no extra offset is needed. Android resizes the window by itself.
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={list}
          // Pushes the content below the see-through iOS header.
          contentInsetAdjustmentBehavior="automatic"
          data={threaded(comments.data ?? [])}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          ListHeaderComponent={
            <CheckInHeader
              checkIn={c}
              t={t}
              onComment={() => input.current?.focus()}
              commentsLoading={comments.loading && !comments.data}
            />
          }
          ListEmptyComponent={
            comments.data ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.noComments}>
                {t('checkInDetail.noComments')}
              </ThemedText>
            ) : undefined
          }
          renderItem={({ item }) => (
            <CommentRow
              comment={item}
              t={t}
              onMenu={() => commentMenu(item)}
              onReply={() => reply(item)}
              nested={!!item.parentId && comments.data!.some((m) => m.id === item.parentId)}
            />
          )}
        />

        <View
          style={[
            styles.composer,
            {
              borderTopColor: theme.separator,
              backgroundColor: theme.background,
              paddingBottom: Math.max(insets.bottom, Spacing.two),
            },
          ]}>
          {error && (
            <ThemedText type="small" style={styles.error}>
              {t('checkInDetail.error')}
            </ThemedText>
          )}
          {mentionQuery != null && (
            <MentionSuggestions query={mentionQuery} onPick={(u) => pick(u.username)} />
          )}
          {replyingTo && (
            <View style={styles.replyingTo}>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                numberOfLines={1}
                style={styles.flex}>
                {t('checkInDetail.replyingTo', { name: replyingTo.user.displayName })}
              </ThemedText>
              <Pressable
                onPress={() => setReplyingTo(null)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('checkInDetail.cancelReply')}>
                <SymbolView
                  name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
                  size={18}
                  tintColor={theme.textSecondary}
                />
              </Pressable>
            </View>
          )}
          <View style={styles.composerRow}>
            <TextInput
              ref={input}
              {...inputProps}
              placeholder={t(
                replyingTo ? 'checkInDetail.replyPlaceholder' : 'checkInDetail.placeholder',
              )}
              placeholderTextColor={theme.textSecondary}
              autoFocus={focus === 'comment'}
              multiline
              maxLength={COMMENT_MAX_LENGTH}
              style={[
                styles.input,
                { color: theme.text, backgroundColor: theme.backgroundElement },
              ]}
            />
            <Pressable
              onPress={send}
              disabled={!canSend}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={t('checkInDetail.send')}
              style={[styles.send, { backgroundColor: theme.tint }, !canSend && styles.disabled]}>
              <SymbolView
                name={{ ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' }}
                size={18}
                weight="bold"
                tintColor={theme.onTint}
              />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

function CheckInHeader({
  checkIn,
  t,
  onComment,
  commentsLoading,
}: {
  checkIn: CheckIn;
  t: I18nT;
  onComment: () => void;
  commentsLoading: boolean;
}) {
  const theme = useTheme();
  const { language } = useI18n();
  const openProfile = useOpenProfile();
  const { user, product } = checkIn;

  return (
    <View style={styles.header}>
      <Pressable
        onPress={() => openProfile(user.id)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.userRow, pressed && { opacity: 0.6 }]}>
        <Avatar url={user.avatarUrl} name={user.displayName} size={48} />
        <View style={styles.flex}>
          <ThemedText type="smallBold">{user.displayName}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            @{user.username} · {formatRelative(checkIn.createdAt, t)}
          </ThemedText>
        </View>
      </Pressable>

      <Pressable
        onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.id } })}
        accessibilityRole="button"
        accessibilityHint={t('checkInDetail.viewProduct')}>
        {({ pressed }) => (
          <View
            style={[
              styles.product,
              { backgroundColor: theme.backgroundElement },
              pressed && { opacity: 0.7 },
            ]}>
            <PouchBadge
              type={product.type}
              size={44}
              imageUrl={product.imageUrl}
              logoUrl={product.brandLogo?.url}
              brand={product.brand}
              flavor={product.flavor}
            />
            <View style={styles.flex}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {product.brand} {product.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {productSubtitle(product, t, language)}
              </ThemedText>
            </View>
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={14}
              tintColor={theme.textSecondary}
            />
          </View>
        )}
      </Pressable>

      {checkIn.rating != null && (
        <View style={styles.ratingRow}>
          <RatingStars value={checkIn.rating} size={22} />
          <ThemedText type="smallBold">{checkIn.rating.toFixed(1)}</ThemedText>
        </View>
      )}
      {!!checkIn.note && <MentionText style={styles.note}>{checkIn.note}</MentionText>}
      {checkIn.location && <CheckInLocation location={checkIn.location} size={15} />}
      {checkIn.photoUrl && (
        <ViewableImage
          url={checkIn.photoUrl}
          style={[styles.photo, { backgroundColor: theme.backgroundSelected }]}
          contentFit="cover"
          transition={200}
          accessibilityIgnoresInvertColors
        />
      )}

      <View style={[styles.actions, { borderColor: theme.separator }]}>
        <CheckInActions checkIn={checkIn} onComment={onComment} />
      </View>

      <ThemedText type="smallBold" style={styles.commentsTitle}>
        {t('checkInDetail.comments')}
        {commentsLoading ? '' : ` · ${checkIn.commentCount}`}
      </ThemedText>
    </View>
  );
}

/** Top comments oldest first, each followed by its replies (also oldest first). */
function threaded(comments: Comment[]): Comment[] {
  const ids = new Set(comments.map((m) => m.id));
  // A reply whose top comment you can't see (its author is blocked) stands on its own.
  const isTop = (m: Comment) => !m.parentId || !ids.has(m.parentId);
  return comments
    .filter(isTop)
    .flatMap((top) => [top, ...comments.filter((m) => m.parentId === top.id)]);
}

function CommentRow({
  comment,
  t,
  onMenu,
  onReply,
  nested,
}: {
  comment: Comment;
  t: I18nT;
  onMenu: () => void;
  onReply: () => void;
  /** Shown indented under the comment it answers. */
  nested: boolean;
}) {
  const theme = useTheme();
  const openProfile = useOpenProfile();
  const author = () => openProfile(comment.user.id);
  // Avatar, text (profile; long press opens the menu too), "Reply" and "…" are sibling buttons.
  return (
    <View style={[styles.comment, nested && styles.reply]}>
      <Pressable
        onPress={author}
        accessibilityRole="button"
        accessibilityLabel={comment.user.displayName}>
        <Avatar
          url={comment.user.avatarUrl}
          name={comment.user.displayName}
          size={nested ? 26 : 32}
        />
      </Pressable>
      <View style={styles.flex}>
        <Pressable onPress={author} onLongPress={onMenu} delayLongPress={350}>
          <ThemedText type="small" themeColor="textSecondary">
            <ThemedText type="smallBold">{comment.user.displayName}</ThemedText>
            {'  '}
            {formatRelative(comment.createdAt, t)}
          </ThemedText>
          <MentionText type="small">{comment.body}</MentionText>
        </Pressable>
        <Pressable
          onPress={onReply}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('checkInDetail.replyTo', { name: comment.user.displayName })}
          style={({ pressed }) => [styles.replyButton, pressed && { opacity: 0.5 }]}>
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.replyText}>
            {t('checkInDetail.reply')}
          </ThemedText>
        </Pressable>
      </View>
      <Pressable
        onPress={onMenu}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={t('checkInDetail.commentMenu')}
        style={({ pressed }) => [styles.commentMenu, pressed && { opacity: 0.5 }]}>
        <SymbolView
          name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }}
          size={16}
          tintColor={theme.textSecondary}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, paddingBottom: Spacing.four },
  header: { gap: Spacing.three, marginBottom: Spacing.two },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two + 4 },
  product: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 4,
    padding: Spacing.two + 4,
    borderRadius: 18,
    borderCurve: 'continuous',
  },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  note: { fontSize: 17, lineHeight: 24 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 18 },
  actions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.two,
  },
  commentsTitle: { marginTop: Spacing.one },
  noComments: { paddingVertical: Spacing.three },
  comment: { flexDirection: 'row', gap: Spacing.two + 4, paddingVertical: Spacing.two },
  reply: { paddingLeft: 32 + Spacing.two + 4 },
  replyButton: { alignSelf: 'flex-start', marginTop: 2 },
  replyText: { fontSize: 13 },
  replyingTo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  commentMenu: { paddingTop: 2, paddingHorizontal: 2 },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    gap: Spacing.one,
  },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    paddingHorizontal: Spacing.three,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 16,
    borderCurve: 'continuous',
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  error: { color: '#E5484D' },
});
