import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import Purchases, {
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage,
} from 'react-native-purchases';
import RevenueCatUI, { PAYWALL_RESULT } from 'react-native-purchases-ui';

import { isDemoMode } from '@/data';

/**
 * Pouchd Plus is sold through the App Store and Google Play, via RevenueCat. RevenueCat's
 * own paywall shows the plans; Customer Center lets people manage or cancel. Our server
 * learns who has Plus from RevenueCat (the revenuecat-sync function sets
 * profiles.premium_until), so the app reads Plus from the profile, never from the phone.
 */

/** The entitlement in RevenueCat that the Plus products unlock. */
export const ENTITLEMENT = 'pouchd_plus';

/**
 * In development the Test Store key: simulated purchases, no App Store needed. The SDK
 * refuses that key in release builds, which use the platform keys from eas.json.
 */
const apiKey =
  (__DEV__ ? process.env.EXPO_PUBLIC_REVENUECAT_TEST_KEY : undefined) ||
  Platform.select({
    ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
    android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
  });

export const purchasesAvailable = !isDemoMode && !!apiKey;

/**
 * RevenueCat's paywall needs our own build. Expo Go has no native module for it, so there
 * the Plus screen lists the plans itself and buys them through RevenueCat's test store.
 */
export const paywallAvailable = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

export interface Plan {
  id: string;
  period: 'monthly' | 'annual';
  /** Localised by the store, e.g. "29,00 kr". */
  price: string;
  pkg: PurchasesPackage;
}

/** The current offering's monthly and annual plans, for when there is no paywall. */
export async function getPlans(): Promise<Plan[]> {
  if (!purchasesAvailable) return [];
  const current = (await Purchases.getOfferings()).current;
  const plans: Plan[] = [];
  for (const [period, pkg] of [
    ['annual', current?.annual],
    ['monthly', current?.monthly],
  ] as const) {
    if (pkg) plans.push({ id: pkg.identifier, period, price: pkg.product.priceString, pkg });
  }
  return plans;
}

/** True when Plus is active afterwards; false when the user cancelled. Throws on errors. */
export async function buy(plan: Plan): Promise<boolean> {
  try {
    return hasPlus((await Purchases.purchasePackage(plan.pkg)).customerInfo);
  } catch (e) {
    if ((e as { code?: string }).code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR)
      return false;
    throw e;
  }
}

let configured = false;
let currentUser: string | null = null;

const hasPlus = (info: CustomerInfo) => !!info.entitlements.active[ENTITLEMENT];

/** Ties purchases to the signed-in account, so Plus follows the account, not the phone. */
export async function identifyPurchaser(userId: string) {
  if (!purchasesAvailable || currentUser === userId) return;
  if (!configured) {
    if (__DEV__) Purchases.setLogLevel(LOG_LEVEL.WARN);
    Purchases.configure({ apiKey: apiKey!, appUserID: userId });
    configured = true;
  } else {
    await Purchases.logIn(userId);
  }
  currentUser = userId;
}

export async function forgetPurchaser() {
  if (!configured || !currentUser) return;
  currentUser = null;
  await Purchases.logOut().catch(() => {});
}

/**
 * Shows RevenueCat's paywall for the current offering. True when the user bought or
 * restored Plus; false when they closed it. Throws when the paywall couldn't be shown.
 */
export async function showPaywall(): Promise<boolean> {
  const result = await RevenueCatUI.presentPaywallIfNeeded({
    requiredEntitlementIdentifier: ENTITLEMENT,
    displayCloseButton: true,
  });
  switch (result) {
    case PAYWALL_RESULT.PURCHASED:
    case PAYWALL_RESULT.RESTORED:
    case PAYWALL_RESULT.NOT_PRESENTED: // Already has Plus in the store; the server may lag.
      return true;
    case PAYWALL_RESULT.ERROR:
      throw new Error('Paywall error');
    default:
      return false;
  }
}

/** True when a Plus purchase was found and restored. */
export async function restore(): Promise<boolean> {
  return hasPlus(await Purchases.restorePurchases());
}

/** RevenueCat's Customer Center: manage, cancel, restore, or ask for a refund. */
export async function showCustomerCenter() {
  await RevenueCatUI.presentCustomerCenter();
}
