import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { CheckIn } from '@/data';
import { useLike } from '@/hooks/use-like';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

import { ThemedText } from './themed-text';

const LIKED_COLOR = '#F2555A';

/** Like and comment buttons with their counts. */
export function CheckInActions({
  checkIn,
  onComment,
}: {
  checkIn: CheckIn;
  onComment: () => void;
}) {
  const { t } = useI18n();
  const theme = useTheme();
  const like = useLike(checkIn);

  return (
    <View style={styles.row}>
      <Pressable
        onPress={like.toggle}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityState={{ selected: like.liked }}
        accessibilityLabel={`${like.liked ? t('checkInDetail.unlike') : t('checkInDetail.like')}, ${t('checkInDetail.likes', { count: like.count })}`}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <SymbolView
          name={
            like.liked
              ? { ios: 'heart.fill', android: 'favorite', web: 'favorite' }
              : { ios: 'heart', android: 'favorite_border', web: 'favorite_border' }
          }
          size={20}
          tintColor={like.liked ? LIKED_COLOR : theme.textSecondary}
        />
        <ThemedText
          type="smallBold"
          style={[styles.count, { color: like.liked ? LIKED_COLOR : theme.textSecondary }]}>
          {like.count > 0 ? like.count : t('checkInDetail.like')}
        </ThemedText>
      </Pressable>

      <Pressable
        onPress={onComment}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${t('checkInDetail.comment')}, ${checkIn.commentCount}`}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <SymbolView
          name={{ ios: 'bubble.right', android: 'chat_bubble_outline', web: 'chat_bubble_outline' }}
          size={19}
          tintColor={theme.textSecondary}
        />
        <ThemedText type="smallBold" style={[styles.count, { color: theme.textSecondary }]}>
          {checkIn.commentCount > 0 ? checkIn.commentCount : t('checkInDetail.comment')}
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.four },
  button: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  pressed: { opacity: 0.5 },
  count: { fontVariant: ['tabular-nums'] },
});
