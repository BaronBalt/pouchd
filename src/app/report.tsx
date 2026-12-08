import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { REPORT_REASONS, repo, type ReportReason, type ReportTarget } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';

/** Report a check-in, comment or profile to the moderators. */
export default function ReportScreen() {
  const { type, id } = useLocalSearchParams<{ type: ReportTarget; id: string }>();
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);

  async function send() {
    if (!reason) return;
    setSending(true);
    setError(false);
    try {
      await repo.report({ targetType: type, targetId: id, reason, details });
      router.back();
      notify(t('report.thanks'));
    } catch {
      setError(true);
      setSending(false);
    }
  }

  const canSend = !!reason && !sending;

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}>
        <ThemedText type="subtitle" style={styles.title}>
          {t(`report.${type}`)}
        </ThemedText>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {t('report.why')}
        </ThemedText>

        <View style={[styles.reasons, { backgroundColor: theme.backgroundElement }]}>
          {REPORT_REASONS.map((r, i) => (
            <Pressable
              key={r}
              onPress={() => setReason(r)}
              accessibilityRole="radio"
              accessibilityState={{ checked: reason === r }}
              style={({ pressed }) => [
                styles.reason,
                i > 0 && {
                  borderTopColor: theme.separator,
                  borderTopWidth: StyleSheet.hairlineWidth,
                },
                pressed && { opacity: 0.6 },
              ]}>
              <ThemedText style={styles.flex}>{t(`report.reasons.${r}`)}</ThemedText>
              {reason === r && (
                <SymbolView
                  name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                  size={18}
                  weight="semibold"
                  tintColor={theme.tint}
                />
              )}
            </Pressable>
          ))}
        </View>

        <TextInput
          value={details}
          onChangeText={setDetails}
          placeholder={t('report.details')}
          placeholderTextColor={theme.textSecondary}
          multiline
          maxLength={500}
          style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
        />

        {error && <ThemedText style={styles.error}>{t('report.error')}</ThemedText>}

        <Pressable onPress={send} disabled={!canSend} accessibilityRole="button">
          <GlassSurface
            interactive
            tintColor={reason ? theme.tint : undefined}
            style={[styles.send, !canSend && { opacity: 0.6 }]}>
            <ThemedText
              type="smallBold"
              style={{ color: reason ? theme.onTint : theme.textSecondary, fontSize: 17 }}>
              {sending ? t('report.sending') : t('report.send')}
            </ThemedText>
          </GlassSurface>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.four, gap: Spacing.three },
  title: { fontSize: 26, lineHeight: 32 },
  reasons: { borderRadius: 18, overflow: 'hidden', borderCurve: 'continuous' },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 2,
    minHeight: 50,
  },
  input: {
    minHeight: 90,
    borderRadius: 18,
    padding: Spacing.three,
    fontSize: 16,
    textAlignVertical: 'top',
    borderCurve: 'continuous',
  },
  error: { color: '#E5484D' },
  send: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
