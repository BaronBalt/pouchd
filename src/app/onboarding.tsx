import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/chip';
import { GlassSurface } from '@/components/glass-surface';
import { TermsContent } from '@/components/terms-content';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { NAME_MAX_LENGTH, repo, shortName, UsernameTakenError } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useI18n, type Language } from '@/i18n';

/** Same rule as the profiles.username check constraint in the database. */
const USERNAME_RE = /^[a-z0-9_]{3,24}$/;

/** Each language named in itself, so you can find yours whatever the app shows now. */
const LANGUAGES: { code: Language; label: string }[] = [
  { code: 'sv', label: 'Svenska' },
  { code: 'en', label: 'English' },
];

export default function OnboardingScreen() {
  // Starts in the device language (English if it isn't one we have); picking one here sticks.
  const { t, language, setPref } = useI18n();
  const theme = useTheme();
  const { refreshProfile } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');

  // Prefill the name Apple/Google gave us (kept private; others see "Ella P.").
  useEffect(() => {
    repo
      .getMyNames()
      .then((n) => {
        if (!n) return;
        setFirstName((v) => v || n.firstName);
        setLastName((v) => v || n.lastName);
      })
      .catch(() => {});
  }, []);
  const [accepted, setAccepted] = useState(false);
  const [showDoc, setShowDoc] = useState<'terms' | 'privacy' | null>(null);
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<'taken' | 'error' | null>(null);

  // Names are optional; without them others see the username.
  const valid = USERNAME_RE.test(username) && accepted;
  const preview = firstName.trim() ? shortName(firstName, lastName) : username || null;

  async function save() {
    if (!valid) return;
    setSaving(true);
    setError(null);
    try {
      await repo.updateMyProfile({ username, firstName, lastName, acceptedTerms: true });
      await refreshProfile();
    } catch (e) {
      setError(e instanceof UsernameTakenError ? 'taken' : 'error');
      setSaving(false);
    }
  }

  const inputStyle = [
    styles.input,
    { color: theme.text, backgroundColor: theme.backgroundElement },
  ];

  return (
    <ThemedView style={styles.flex}>
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.header}>
            <ThemedText type="subtitle">{t('onboarding.title')}</ThemedText>
            <ThemedText themeColor="textSecondary">{t('onboarding.body')}</ThemedText>
          </View>

          <View style={styles.field}>
            <ThemedText type="smallBold">{t('profile.language')}</ThemedText>
            <View style={styles.langRow}>
              {LANGUAGES.map((l) => (
                <Chip
                  key={l.code}
                  label={l.label}
                  selected={language === l.code}
                  onPress={() => setPref(l.code)}
                />
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <ThemedText type="smallBold">{t('onboarding.username')}</ThemedText>
            <View style={[styles.inputRow, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText themeColor="textSecondary">@</ThemedText>
              <TextInput
                value={username}
                onChangeText={(v) => {
                  setUsername(v.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                  setError(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                autoFocus
                maxLength={24}
                placeholder={Platform.OS === 'ios' ? 'pouchlover' : 'snuslover'}
                placeholderTextColor={theme.textSecondary}
                style={[styles.inputFlex, { color: theme.text }]}
                returnKeyType="done"
                onSubmitEditing={save}
              />
            </View>
            <ThemedText
              type="small"
              style={{ color: error === 'taken' ? '#E5484D' : theme.textSecondary }}>
              {error === 'taken' ? t('onboarding.taken') : t('onboarding.rules')}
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
                  placeholderTextColor={theme.textSecondary}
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
                  placeholderTextColor={theme.textSecondary}
                />
              </View>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {preview ? t('onboarding.namePreview', { name: preview }) : t('onboarding.nameHint')}
            </ThemedText>
          </View>

          {/* Checkbox and link are sibling buttons, not one inside the other. */}
          <View style={styles.termsRow}>
            <Pressable
              onPress={() => setAccepted((a) => !a)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: accepted }}
              accessibilityLabel={`${t('terms.accept')} ${t('terms.acceptLink')}`}
              hitSlop={8}
              style={styles.termsCheck}>
              <SymbolView
                name={
                  accepted
                    ? { ios: 'checkmark.square.fill', android: 'check_box', web: 'check_box' }
                    : {
                        ios: 'square',
                        android: 'check_box_outline_blank',
                        web: 'check_box_outline_blank',
                      }
                }
                size={26}
                tintColor={accepted ? theme.tint : theme.textSecondary}
              />
              <ThemedText>{t('terms.accept')}</ThemedText>
            </Pressable>
            <Pressable onPress={() => setShowDoc('terms')} accessibilityRole="link" hitSlop={8}>
              <ThemedText style={{ color: theme.tint, fontWeight: '600' }}>
                {t('terms.acceptLink')}
              </ThemedText>
            </Pressable>
          </View>

          <Pressable
            onPress={() => setShowDoc('privacy')}
            accessibilityRole="link"
            hitSlop={8}
            style={styles.privacyLink}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              {t('onboarding.privacyLink')}
            </ThemedText>
          </Pressable>

          {error === 'error' && (
            <ThemedText style={{ color: '#E5484D' }}>{t('onboarding.error')}</ThemedText>
          )}

          <View style={styles.spacer} />

          <Pressable onPress={save} disabled={!valid || saving} accessibilityRole="button">
            <GlassSurface
              interactive
              tintColor={valid ? theme.tint : undefined}
              style={[styles.button, (!valid || saving) && { opacity: 0.6 }]}>
              <ThemedText
                type="smallBold"
                style={{ color: valid ? theme.onTint : theme.textSecondary, fontSize: 17 }}>
                {t('onboarding.save')}
              </ThemedText>
            </GlassSurface>
          </Pressable>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* An overlay, not a route: during onboarding only that screen is reachable. */}
      <Modal
        visible={showDoc !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowDoc(null)}>
        <ThemedView style={[styles.flex, Platform.OS !== 'ios' && { paddingTop: insets.top }]}>
          <View style={[styles.termsHeader, { borderBottomColor: theme.separator }]}>
            <ThemedText type="smallBold" style={styles.flex}>
              {t(showDoc === 'privacy' ? 'privacy.title' : 'terms.title')}
            </ThemedText>
            <Pressable onPress={() => setShowDoc(null)} accessibilityRole="button" hitSlop={8}>
              <ThemedText style={{ color: theme.tint, fontWeight: '600' }}>
                {t('terms.close')}
              </ThemedText>
            </Pressable>
          </View>
          <TermsContent doc={showDoc ?? 'terms'} bottomInset={insets.bottom} />
        </ThemedView>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, padding: Spacing.four, gap: Spacing.four },
  header: { gap: Spacing.two, paddingTop: Spacing.five },
  field: { gap: Spacing.two },
  langRow: { flexDirection: 'row', gap: Spacing.two },
  nameRow: { flexDirection: 'row', gap: Spacing.two },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: Spacing.three,
    gap: Spacing.one,
    borderCurve: 'continuous',
  },
  inputFlex: { flex: 1, fontSize: 17, paddingVertical: Spacing.three },
  input: {
    borderRadius: 16,
    padding: Spacing.three,
    fontSize: 17,
    borderCurve: 'continuous',
  },
  spacer: { flex: 1 },
  termsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  termsRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
  privacyLink: { alignSelf: 'flex-start', marginTop: -Spacing.two },
  termsCheck: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  button: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
