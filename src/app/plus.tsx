import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { isDemoMode, repo, useQuery } from '@/data';
import { useAuth } from '@/hooks/use-auth';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';
import {
  buy,
  getPlans,
  paywallAvailable,
  purchasesAvailable,
  restore,
  showCustomerCenter,
  showPaywall,
  type Plan,
} from '@/lib/purchases';

const FEATURES: { key: string; icon: SymbolViewProps['name'] }[] = [
  { key: 'stats', icon: { ios: 'chart.bar.xaxis', android: 'insights', web: 'insights' } },
  { key: 'match', icon: { ios: 'person.2.wave.2.fill', android: 'group', web: 'group' } },
  { key: 'lists', icon: { ios: 'list.bullet.rectangle', android: 'list', web: 'list' } },
  { key: 'favorites', icon: { ios: 'star.fill', android: 'star', web: 'star' } },
  {
    key: 'filters',
    icon: { ios: 'line.3.horizontal.decrease', android: 'filter_list', web: 'filter_list' },
  },
  { key: 'icons', icon: { ios: 'app.badge', android: 'apps', web: 'apps' } },
  { key: 'badge', icon: { ios: 'paintpalette.fill', android: 'palette', web: 'palette' } },
];

/** What Pouchd Plus gives you, and where to buy, restore or manage it. */
export default function PlusScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { profile, refreshProfile } = useAuth();
  const premium = profile?.premium ?? false;
  const [busy, setBusy] = useState(false);

  /**
   * Asks our server to check the store, then reloads the profile. The store can take a
   * moment to report a new purchase, so it tries a few times.
   */
  async function waitForPlus() {
    for (let i = 0; i < 5; i++) {
      await repo.syncPremium().catch(() => {});
      if ((await repo.getMe())?.premium) break;
      await new Promise((r) => setTimeout(r, 2000));
    }
    await refreshProfile();
  }

  /** Through RevenueCat's paywall, or straight to a plan where there is no paywall (Expo Go). */
  async function purchase(plan?: Plan) {
    setBusy(true);
    try {
      if (await (plan ? buy(plan) : showPaywall())) {
        await waitForPlus();
        notify(t('plus.thanks'));
      }
    } catch (e) {
      notify(__DEV__ ? `${t('plus.error')}\n\n${(e as Error).message}` : t('plus.error'));
    } finally {
      setBusy(false);
    }
  }

  async function onRestore() {
    setBusy(true);
    try {
      if (await restore()) {
        await waitForPlus();
        notify(t('plus.restored'));
      } else notify(t('plus.nothingToRestore'));
    } catch {
      notify(t('plus.error'));
    } finally {
      setBusy(false);
    }
  }

  async function onManage() {
    await showCustomerCenter().catch(() => notify(t('plus.error')));
    // Cancelling keeps Plus until the period ends; the server learns of it from RevenueCat.
    await repo.syncPremium().catch(() => {});
    await refreshProfile();
  }

  async function setDemo(on: boolean) {
    await repo.setDemoPremium?.(on);
    await refreshProfile();
  }

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}>
        <View style={styles.hero}>
          <SymbolView
            name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
            size={44}
            tintColor={theme.tint}
          />
          <ThemedText type="subtitle" style={styles.center}>
            {premium ? t('plus.active') : t('plus.headline')}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            {t('plus.intro')}
          </ThemedText>
        </View>

        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f.key} style={styles.feature}>
              <SymbolView name={f.icon} size={22} tintColor={theme.tint} style={styles.icon} />
              <View style={styles.flex}>
                <ThemedText type="smallBold">{t(`plus.features.${f.key}.title`)}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t(`plus.features.${f.key}.text`)}
                </ThemedText>
              </View>
            </View>
          ))}
        </View>

        {premium ? (
          purchasesAvailable && (
            <Pressable onPress={onManage} accessibilityRole="button">
              <ThemedText type="smallBold" style={[styles.center, { color: theme.tint }]}>
                {t('plus.manage')}
              </ThemedText>
            </Pressable>
          )
        ) : purchasesAvailable ? (
          <View style={styles.buy}>
            {paywallAvailable ? (
              <Pressable onPress={() => purchase()} disabled={busy} accessibilityRole="button">
                <GlassSurface
                  interactive
                  tintColor={theme.tint}
                  style={[styles.button, busy && styles.dim]}>
                  {busy ? (
                    <ActivityIndicator color={theme.onTint} />
                  ) : (
                    <ThemedText type="smallBold" style={{ fontSize: 17, color: theme.onTint }}>
                      {t('plus.seePlans')}
                    </ThemedText>
                  )}
                </GlassSurface>
              </Pressable>
            ) : (
              <PlanButtons busy={busy} onBuy={purchase} />
            )}
            <Pressable onPress={onRestore} disabled={busy} accessibilityRole="button">
              <ThemedText type="smallBold" style={[styles.center, { color: theme.tint }]}>
                {t('plus.restore')}
              </ThemedText>
            </Pressable>
          </View>
        ) : (
          <ThemedText themeColor="textSecondary" style={styles.center}>
            {isDemoMode ? t('plus.demo') : t('plus.soon')}
          </ThemedText>
        )}

        {isDemoMode && (
          <Pressable onPress={() => setDemo(!premium)} accessibilityRole="button">
            <GlassSurface interactive tintColor={theme.tint} style={styles.button}>
              <ThemedText type="smallBold" style={{ fontSize: 17, color: theme.onTint }}>
                {premium ? t('plus.demoOff') : t('plus.demoOn')}
              </ThemedText>
            </GlassSurface>
          </Pressable>
        )}

        {purchasesAvailable && !premium && (
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {t('plus.legal')}
          </ThemedText>
        )}
        <View style={styles.links}>
          <Pressable onPress={() => router.push('/terms')} accessibilityRole="link">
            <ThemedText type="small" style={{ color: theme.tint }}>
              {t('terms.title')}
            </ThemedText>
          </Pressable>
          <Pressable onPress={() => router.push('/privacy')} accessibilityRole="link">
            <ThemedText type="small" style={{ color: theme.tint }}>
              {t('privacy.title')}
            </ThemedText>
          </Pressable>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

/** Expo Go has no paywall: the plans as plain buttons, bought through the test store. */
function PlanButtons({ busy, onBuy }: { busy: boolean; onBuy: (plan: Plan) => void }) {
  const { t } = useI18n();
  const theme = useTheme();
  const plans = useQuery('plus-plans', () => getPlans());
  if (plans.loading) return <ActivityIndicator />;
  if (plans.error || !plans.data?.length)
    return (
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {__DEV__ && plans.error ? plans.error.message : t('plus.noPlans')}
      </ThemedText>
    );
  return plans.data.map((plan) => (
    <Pressable key={plan.id} onPress={() => onBuy(plan)} disabled={busy} accessibilityRole="button">
      <GlassSurface
        interactive
        tintColor={plan.period === 'annual' ? theme.tint : undefined}
        style={[styles.button, busy && styles.dim]}>
        <ThemedText
          type="smallBold"
          style={{ fontSize: 17, color: plan.period === 'annual' ? theme.onTint : theme.text }}>
          {t(`plus.${plan.period}`, { price: plan.price })}
        </ThemedText>
      </GlassSurface>
    </Pressable>
  ));
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.four },
  hero: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two },
  center: { textAlign: 'center' },
  features: { gap: Spacing.three },
  feature: { flexDirection: 'row', gap: Spacing.three, alignItems: 'flex-start' },
  icon: { width: 28, marginTop: 2 },
  buy: { gap: Spacing.three },
  button: { height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.four },
});
