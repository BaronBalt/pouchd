import { Image } from 'expo-image';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { SymbolView } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/chip';
import { MentionSuggestions } from '@/components/mention-suggestions';
import { GlassSurface } from '@/components/glass-surface';
import { RatingStars } from '@/components/rating-stars';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useMentionInput } from '@/hooks/use-mention-input';
import { useTheme } from '@/hooks/use-theme';
import { FLAVOR_TAGS, POUCH_TAGS, type CheckInTag } from '@/data';
import { useI18n } from '@/i18n';
import type { PickedImage } from '@/lib/pick-image';
import { selectImage } from '@/lib/select-image';

/** A photo already on the check-in (a URL) or one just picked (a local file). */
type FormPhoto = Pick<PickedImage, 'uri'> & Partial<Pick<PickedImage, 'width' | 'height'>>;

export interface CheckInFormValues {
  rating: number | null;
  note: string;
  location: string | null;
  tags: CheckInTag[];
  /** Undefined when the photo wasn't touched, null when removed, else the new local file. */
  photoUri: string | null | undefined;
}

/** The fields of a check-in, shared by checking in and editing a check-in. */
export function CheckInForm({
  title,
  banner,
  initial,
  saveLabel,
  onSave,
}: {
  title?: string;
  /** Shown under the title, e.g. the scanned barcode. */
  banner?: ReactNode;
  initial?: {
    rating: number | null;
    note: string;
    location: string | null;
    tags: CheckInTag[];
    photoUrl: string | null;
  };
  saveLabel: string;
  /** Throw to show the error and let the user try again. */
  onSave: (values: CheckInFormValues) => Promise<void>;
}) {
  const { t } = useI18n();
  const theme = useTheme();
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();

  const [rating, setRating] = useState<number | null>(initial?.rating ?? null);
  const {
    text: note,
    inputProps: noteProps,
    mentionQuery,
    pick,
  } = useMentionInput(initial?.note ?? '');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [tags, setTags] = useState<CheckInTag[]>(initial?.tags ?? []);
  const toggleTag = (tag: CheckInTag) =>
    setTags((current) =>
      current.includes(tag) ? current.filter((x) => x !== tag) : [...current, tag],
    );
  const [photo, setPhoto] = useState<FormPhoto | null>(
    initial?.photoUrl ? { uri: initial.photoUrl } : null,
  );
  const [photoChanged, setPhotoChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  function changePhoto(next: FormPhoto | null) {
    setPhoto(next);
    setPhotoChanged(true);
  }

  async function save() {
    setSaving(true);
    setError(false);
    try {
      await onSave({
        rating,
        note: note.trim(),
        location: location.trim() || null,
        tags,
        photoUri: photoChanged ? (photo?.uri ?? null) : undefined,
      });
    } catch {
      setError(true);
      setSaving(false);
    }
  }

  async function choosePhoto() {
    const picked = await selectImage(t, { maxSize: 1600, canRemove: !!photo });
    if (picked === 'remove') changePhoto(null);
    else if (picked) changePhoto(picked);
  }

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        // The header is see-through on iOS. iOS's own inset was sometimes 0 when the page was
        // opened from the "+" tab with its search active, leaving the title under the header,
        // so the space is set from the header's height instead.
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[
          styles.content,
          Platform.OS === 'ios' && {
            paddingTop: headerHeight + Spacing.four,
            paddingBottom: insets.bottom + Spacing.four,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets>
        {!!title && (
          <ThemedText type="subtitle" style={styles.title}>
            {title}
          </ThemedText>
        )}
        {banner}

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

        <View style={styles.noteBlock}>
          <TextInput
            {...noteProps}
            placeholder={t('checkIn.notePlaceholder')}
            placeholderTextColor={theme.textSecondary}
            multiline
            maxLength={500}
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          {mentionQuery != null && (
            <MentionSuggestions query={mentionQuery} onPick={(u) => pick(u.username)} />
          )}
        </View>

        <View style={[styles.locationRow, { backgroundColor: theme.backgroundElement }]}>
          <SymbolView
            name={{ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }}
            size={18}
            tintColor={theme.textSecondary}
          />
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder={t('checkIn.locationPlaceholder')}
            placeholderTextColor={theme.textSecondary}
            maxLength={80}
            returnKeyType="done"
            accessibilityLabel={t('checkIn.location')}
            style={[styles.locationInput, { color: theme.text }]}
          />
          {!!location && (
            <Pressable
              onPress={() => setLocation('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('checkIn.locationClear')}>
              <SymbolView
                name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
                size={20}
                tintColor={theme.textSecondary}
              />
            </Pressable>
          )}
        </View>

        <TagPicker
          title={t('tags.flavor')}
          options={FLAVOR_TAGS}
          selected={tags}
          onToggle={toggleTag}
        />
        <TagPicker
          title={t('tags.pouch')}
          options={POUCH_TAGS}
          selected={tags}
          onToggle={toggleTag}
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
                style={[
                  styles.photo,
                  { aspectRatio: photo.width && photo.height ? photo.width / photo.height : 4 / 3 },
                ]}
                contentFit="cover"
              />
            </Pressable>
            <Pressable
              onPress={() => changePhoto(null)}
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
              {saving ? t('checkIn.saving') : saveLabel}
            </ThemedText>
          </GlassSurface>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

function TagPicker({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: readonly CheckInTag[];
  selected: CheckInTag[];
  onToggle: (tag: CheckInTag) => void;
}) {
  const { t } = useI18n();
  return (
    <View style={styles.tagBlock}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <View style={styles.tagRow}>
        {options.map((tag) => (
          <Chip
            key={tag}
            label={t(`tags.${tag}`)}
            selected={selected.includes(tag)}
            onPress={() => onToggle(tag)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  noteBlock: { gap: Spacing.two },
  tagBlock: { gap: Spacing.two },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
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
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    minHeight: 52,
    borderRadius: 18,
    paddingHorizontal: Spacing.three,
    borderCurve: 'continuous',
  },
  locationInput: { flex: 1, fontSize: 16, paddingVertical: Spacing.two },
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
