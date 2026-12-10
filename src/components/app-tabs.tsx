import { NativeTabs } from 'expo-router/native-tabs';

import { repo, useQuery } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';

/**
 * Native system tab bar: on iOS 26 this is Apple's Liquid Glass tab bar
 * (always fully shown; minimizing on scroll got stuck hidden); on Android a Material bar.
 * The "+" check-in tab uses the system's search slot, which iOS 26 draws as a
 * separate round glass button to the right of the bar; on Android it's a 4th tab.
 */
export default function AppTabs() {
  const { t } = useI18n();
  const theme = useTheme();
  // Unanswered friend requests show as a red count on the profile tab.
  const requests = useQuery('friend-requests', () => repo.listFriendRequests());
  const requestCount = requests.data?.length ?? 0;

  return (
    <NativeTabs minimizeBehavior="never" tintColor={theme.tint}>
      <NativeTabs.Trigger name="(home)">
        <NativeTabs.Trigger.Label>{t('tabs.feed')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search">
        <NativeTabs.Trigger.Label>{t('tabs.search')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>{t('tabs.profile')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          md="account_circle"
        />
        <NativeTabs.Trigger.Badge hidden={!requestCount}>
          {requestCount ? String(requestCount) : undefined}
        </NativeTabs.Trigger.Badge>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="checkin" role="search">
        <NativeTabs.Trigger.Label>{t('product.checkIn')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="plus" md="add" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
