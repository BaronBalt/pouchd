import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { RatingStars } from '@/components/rating-stars';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { invalidateQueries, repo, useQuery } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import type { PickedImage } from '@/lib/pick-image';
import { selectImage } from '@/lib/select-image';

export default function NewCheckInScreen() {
  // via=tab: opened from the "+" check-in tab; after saving, show the feed.
  const { productId: id, via } = useLocalSearchParams<{ productId: string; via?: string }>();
  const { t } = useI18n();
  const theme = useTheme();
  const product = useQuery(`product:${id}`, () => repo.getProduct(id));

  const [rating, setRating] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  async function save() {
    setSaving(true);
    setError(false);
    try {
      await repo.createCheckIn({
        productId: id,
        rating,
        note: note.trim(),
        photoUri: photo?.uri ?? null,
      });
      invalidateQueries();
      router.back();
      if (via === 'tab') router.navigate('/');
    } catch {
      setError(true);
      setSaving(false);
    }
  }

  async function choosePhoto() {
    const picked = await selectImage(t, { maxSize: 1600, canRemove: !!photo });
    if (picked === 'remove') setPhoto(null);
    else if (picked) setPhoto(picked);
  }

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        // iOS 26 headers are see-through glass; this insets the content below them.
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets>
        {product.data && (
          <ThemedText type="subtitle" style={styles.title}>
            {product.data.brand} {product.data.name}
          </ThemedText>
        )}

        <View style={styles.ratingBlock}>
          <ThemedText type="smallBold">{t('checkIn.rating')}</ThemedText>
          <View style={styles.ratingRow}>
            <RatingStars value={rating} size={36} onChange={setRating} />
            <ThemedText type="subtitle" style={styles.ratingValue}>
              {rating?.toFixed(1) ?? '–'}
            </ThemedText>
          </View>
          {rating != null && (
            <Pressable onPress={() => setRating(null)}>
              <ThemedText type="linkPrimary" style={{ color: theme.tint }}>
                {t('checkIn.clear')}
              </ThemedText>
            </Pressable>
          )}
        </View>

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={t('checkIn.notePlaceholder')}
          placeholderTextColor={theme.textSecondary}
          multiline
          maxLength={500}
          style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
        />

        {photo ? (
          <View>
            {/* Tap the photo to replace it; the x removes it. Siblings, not nested buttons. */}
            <Pressable
              onPress={choosePhoto}
              accessibilityRole="button"
              accessibilityLabel={t('images.addPhoto')}>
              <Image
                source={{ uri: photo.uri }}
                style={[styles.photo, { aspectRatio: photo.width / photo.height || 4 / 3 }]}
                contentFit="cover"
              />
            </Pressable>
            <Pressable
              onPress={() => setPhoto(null)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('images.remove')}
              style={styles.removePhoto}>
              <SymbolView
                name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
                size={28}
                tintColor="#fff"
              />
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={choosePhoto} accessibilityRole="button">
            <View style={[styles.addPhoto, { borderColor: theme.separator }]}>
              <SymbolView
                name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }}
                size={22}
                tintColor={theme.tint}
              />
              <ThemedText type="smallBold" style={{ color: theme.tint }}>
                {t('images.addPhoto')}
              </ThemedText>
            </View>
          </Pressable>
        )}

        {error && <ThemedText style={{ color: '#E5484D' }}>{t('checkIn.error')}</ThemedText>}

        <Pressable onPress={save} disabled={saving} accessibilityRole="button">
          <GlassSurface
            interactive
            tintColor={theme.tint}
            style={[styles.save, saving && { opacity: 0.6 }]}>
            <ThemedText type="smallBold" style={{ color: theme.onTint, fontSize: 17 }}>
              {saving ? t('checkIn.saving') : t('checkIn.save')}
            </ThemedText>
          </GlassSurface>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.four, gap: Spacing.four },
  title: { fontSize: 26, lineHeight: 32 },
  ratingBlock: { gap: Spacing.two },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  ratingValue: { fontVariant: ['tabular-nums'] },
  input: {
    minHeight: 110,
    borderRadius: 18,
    padding: Spacing.three,
    fontSize: 16,
    textAlignVertical: 'top',
    borderCurve: 'continuous',
  },
  addPhoto: {
    height: 64,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderCurve: 'continuous',
  },
  photo: { width: '100%', maxHeight: 360, borderRadius: 18 },
  removePhoto: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  save: {
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
