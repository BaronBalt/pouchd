import { BannerColorPicker } from '@/components/banner-color-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { BIO_MAX_LENGTH, NAME_MAX_LENGTH, repo, shortName, useQuery } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';

/** Your display name and (private, optional) first and last name. */
export default function EditProfileScreen() {
  const names = useQuery('my-names', () => repo.getMyNames());
  // The form starts from the saved names, so it waits for them.
  if (names.loading && names.data === undefined) return <ThemedView style={styles.flex} />;
  return <EditProfileForm saved={names.data ?? null} />;
}

function EditProfileForm({ saved }: { saved: { firstName: string; lastName: string } | null }) {
  const { t } = useI18n();
  const theme = useTheme();
  const { profile, refreshProfile } = useAuth();

  const savedFirst = saved?.firstName ?? '';
  const savedLast = saved?.lastName ?? '';
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [firstName, setFirstName] = useState(savedFirst);
  const [lastName, setLastName] = useState(savedLast);
  const [saving, setSaving] = useState(false);

  const namesChanged = firstName.trim() !== savedFirst || lastName.trim() !== savedLast;
  const displayChanged = displayName.trim() !== (profile?.displayName ?? '');
  const bioChanged = bio.trim() !== (profile?.bio ?? '');
  const changed = namesChanged || displayChanged || bioChanged;
  const fallback = shortName(firstName, lastName) || (profile ? `@${profile.username}` : '');

  async function save() {
    if (!profile || !changed) return;
    setSaving(true);
    try {
      // Names first: while you haven't picked your own display name, they set it.
      if (namesChanged) {
        await repo.updateMyProfile({ username: profile.username, firstName, lastName });
      }
      if (displayChanged) await repo.setDisplayName(displayName.trim() || null);
      if (bioChanged) await repo.setBio(bio.trim() || null);
      await refreshProfile();
      router.back();
    } catch {
      notify(t('editProfile.error'));
      setSaving(false);
    }
  }

  const inputStyle = [
    styles.input,
    { color: theme.text, backgroundColor: theme.backgroundElement },
  ];

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets>
        <View style={styles.field}>
          <ThemedText type="smallBold">{t('editProfile.displayName')}</ThemedText>
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            placeholder={fallback}
            placeholderTextColor={theme.textSecondary}
            maxLength={50}
            autoCapitalize="words"
            accessibilityLabel={t('editProfile.displayName')}
            style={inputStyle}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {t('editProfile.displayNameHint', { fallback })}
          </ThemedText>
        </View>

        <View style={styles.field}>
          <ThemedText type="smallBold">{t('editProfile.bio')}</ThemedText>
          <TextInput
            value={bio}
            onChangeText={setBio}
            placeholder={t('editProfile.bioPlaceholder')}
            placeholderTextColor={theme.textSecondary}
            maxLength={BIO_MAX_LENGTH}
            multiline
            accessibilityLabel={t('editProfile.bio')}
            style={[inputStyle, styles.bioInput]}
          />
          <ThemedText type="small" themeColor="textSecondary" style={styles.counter}>
            {bio.length}/{BIO_MAX_LENGTH}
          </ThemedText>
        </View>

        <View style={styles.field}>
          <View style={styles.nameRow}>
            <View style={[styles.field, styles.flex]}>
              <ThemedText type="smallBold">{t('onboarding.firstName')}</ThemedText>
              <TextInput
                value={firstName}
                onChangeText={setFirstName}
                maxLength={NAME_MAX_LENGTH}
                autoComplete="given-name"
                textContentType="givenName"
                autoCapitalize="words"
                style={inputStyle}
              />
            </View>
            <View style={[styles.field, styles.flex]}>
              <ThemedText type="smallBold">{t('onboarding.lastName')}</ThemedText>
              <TextInput
                value={lastName}
                onChangeText={setLastName}
                maxLength={NAME_MAX_LENGTH}
                autoComplete="family-name"
                textContentType="familyName"
                autoCapitalize="words"
                style={inputStyle}
              />
            </View>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {t('editProfile.namesHint')}
          </ThemedText>
        </View>

        <BannerColorPicker />

        <Pressable onPress={save} disabled={!changed || saving} accessibilityRole="button">
          <GlassSurface
            interactive
            tintColor={changed ? theme.tint : undefined}
            style={[styles.button, (!changed || saving) && styles.dim]}>
            <ThemedText
              type="smallBold"
              style={{ color: changed ? theme.onTint : theme.textSecondary, fontSize: 17 }}>
              {saving ? t('editProfile.saving') : t('editProfile.save')}
            </ThemedText>
          </GlassSurface>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.four },
  field: { gap: Spacing.two },
  nameRow: { flexDirection: 'row', gap: Spacing.three },
  input: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
    borderCurve: 'continuous',
  },
  bioInput: { height: 96, paddingTop: Spacing.three, textAlignVertical: 'top' },
  counter: { alignSelf: 'flex-end' },
  button: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
});
