import { Platform } from 'react-native';
import Purchases, { PURCHASES_ERROR_CODE, type PurchasesPackage } from 'react-native-purchases';

import { isDemoMode } from '@/data';

/**
 * Pouchd Plus is sold through the App Store and Google Play, via RevenueCat. RevenueCat
 * tells our server who has Plus (a webhook sets profiles.premium_until); the app only
 * starts purchases and restores them, and reads Plus from the profile.
 */
const apiKey = Platform.select({
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
});

/** The entitlement in RevenueCat that Plus products unlock. */
const ENTITLEMENT = 'plus';

export const purchasesAvailable = !isDemoMode && !!apiKey;

export interface Plan {
  id: string;
  period: 'monthly' | 'annual';
  /** Localised by the store, e.g. "29,00 kr". */
  price: string;
  pkg: PurchasesPackage;
}

let configured = false;
let currentUser: string | null = null;

/** Ties purchases to the signed-in account, so Plus follows the account, not the phone. */
export async function identifyPurchaser(userId: string) {
  if (!purchasesAvailable || currentUser === userId) return;
  if (!configured) {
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

export async function getPlans(): Promise<Plan[]> {
  if (!purchasesAvailable) return [];
  const offerings = await Purchases.getOfferings();
  const current = offerings.current;
  if (!current) return [];
  const plans: Plan[] = [];
  if (current.monthly)
    plans.push({
      id: current.monthly.identifier,
      period: 'monthly',
      price: current.monthly.product.priceString,
      pkg: current.monthly,
    });
  if (current.annual)
    plans.push({
      id: current.annual.identifier,
      period: 'annual',
      price: current.annual.product.priceString,
      pkg: current.annual,
    });
  return plans;
}

/** True when Plus is active afterwards; false when the user cancelled. Throws on errors. */
export async function buy(plan: Plan): Promise<boolean> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(plan.pkg);
    return !!customerInfo.entitlements.active[ENTITLEMENT];
  } catch (e) {
    if ((e as { code?: string }).code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR)
      return false;
    throw e;
  }
}

/** True when a Plus purchase was found and restored. */
export async function restore(): Promise<boolean> {
  const info = await Purchases.restorePurchases();
  return !!info.entitlements.active[ENTITLEMENT];
}

/** Where the store lets people cancel or change their subscription. */
export async function manageSubscriptionUrl(): Promise<string | null> {
  if (!purchasesAvailable) return null;
  const info = await Purchases.getCustomerInfo();
  return info.managementURL;
}
