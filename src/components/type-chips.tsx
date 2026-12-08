import { ScrollView, StyleSheet } from 'react-native';

import { Chip } from '@/components/chip';
import { Spacing } from '@/constants/theme';
import { VISIBLE_POUCH_TYPES, type PouchType } from '@/data';
import { useI18n } from '@/i18n';

/** "All · Snus · Nicotine · Nicotine-free · Caffeine": one page per product type. */
export function TypeChips({
  value,
  onChange,
}: {
  value: PouchType | undefined;
  onChange: (type: PouchType | undefined) => void;
}) {
  const { t } = useI18n();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}>
      <Chip label={t('search.all')} selected={!value} onPress={() => onChange(undefined)} />
      {VISIBLE_POUCH_TYPES.map((pt) => (
        <Chip
          key={pt}
          label={t(`typesShort.${pt}`)}
          selected={value === pt}
          onPress={() => onChange(pt)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chips: { gap: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
});
