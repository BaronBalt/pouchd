import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useI18n } from '@/i18n';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

/** Web preview only: the real apps use the native tab bar in app-tabs.tsx. */
export default function AppTabs() {
  const { t } = useI18n();
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList style={styles.list}>
        <TabTrigger name="home" href="/" asChild>
          <TabButton>{t('tabs.feed')}</TabButton>
        </TabTrigger>
        <TabTrigger name="search" href="/search" asChild>
          <TabButton>{t('tabs.search')}</TabButton>
        </TabTrigger>
        <TabTrigger name="profile" href="/profile" asChild>
          <TabButton>{t('tabs.profile')}</TabButton>
        </TabTrigger>
        <TabTrigger name="checkin" href="/checkin" asChild>
          <TabButton>+ {t('product.checkIn')}</TabButton>
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

function TabButton({ children, isFocused, ref: _ref, ...props }: TabTriggerSlotProps) {
  return (
    <Pressable {...props}>
      <ThemedView
        type={isFocused ? 'backgroundSelected' : 'backgroundElement'}
        style={styles.button}>
        <ThemedText type="small" themeColor={isFocused ? 'text' : 'textSecondary'}>
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    position: 'absolute',
    bottom: Spacing.three,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  button: { paddingVertical: Spacing.two, paddingHorizontal: Spacing.three, borderRadius: 999 },
});
