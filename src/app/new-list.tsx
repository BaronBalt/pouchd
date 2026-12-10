import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { PlusLock } from '@/components/plus-lock';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { FREE_LIST_LIMIT, invalidateQueries, LIST_NAME_MAX_LENGTH, repo, useQuery } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

/**
 * Names a new list, or renames one (`listId`). With `productId` the pouch goes straight
 * into the new list.
 */
export default function NewListScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const { profile } = useAuth();
  const {
    listId,
    productId,
    name: currentName,
  } = useLocalSearchParams<{
    listId?: string;
    productId?: string;
    name?: string;
  }>();
  const [name, setName] = useState(currentName ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const mine = useQuery(`lists:${profile?.id}`, () =>
    profile ? repo.listUserLists(profile.id) : Promise.resolve([]),
  );

  const atLimit = !listId && !profile?.premium && (mine.data?.length ?? 0) >= FREE_LIST_LIMIT;
  const valid = name.trim().length > 0;

  async function save() {
    setSaving(true);
    setError(false);
    try {
      if (listId) await repo.renameList(listId, name);
      else {
        const list = await repo.createList(name);
        if (productId) await repo.setInList(list.id, productId, true);
      }
      invalidateQueries();
      router.back();
    } catch {
      setError(true);
      setSaving(false);
    }
  }

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen options={{ title: listId ? t('lists.rename') : t('lists.new') }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {atLimit ? (
          <PlusLock title={t('plus.features.lists.title')} text={t('lists.limit')} />
        ) : (
          <>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('lists.namePlaceholder')}
              placeholderTextColor={theme.textSecondary}
              maxLength={LIST_NAME_MAX_LENGTH}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => valid && save()}
              accessibilityLabel={t('lists.name')}
              style={[
                styles.input,
                { color: theme.text, backgroundColor: theme.backgroundElement },
              ]}
            />
            {error && <ThemedText style={{ color: '#E5484D' }}>{t('lists.error')}</ThemedText>}
            <Pressable onPress={save} disabled={!valid || saving} accessibilityRole="button">
              <GlassSurface
                interactive
                tintColor={valid ? theme.tint : undefined}
                style={[styles.button, (!valid || saving) && styles.dim]}>
                <ThemedText
                  type="smallBold"
                  style={{ fontSize: 17, color: valid ? theme.onTint : theme.textSecondary }}>
                  {listId ? t('lists.save') : t('lists.create')}
                </ThemedText>
              </GlassSurface>
            </Pressable>
          </>
        )}
        <View />
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.three },
  input: { borderRadius: 14, paddingHorizontal: Spacing.three, height: 48, fontSize: 17 },
  button: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
});
