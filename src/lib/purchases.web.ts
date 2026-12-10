// The website only shows the privacy policy and terms; there is nothing to buy there.
export const ENTITLEMENT = 'pouchd_plus';
export const purchasesAvailable = false;
export async function identifyPurchaser(_userId: string) {}
export async function forgetPurchaser() {}
export async function showPaywall(): Promise<boolean> {
  return false;
}
export async function restore(): Promise<boolean> {
  return false;
}
export async function showCustomerCenter() {}
export const paywallAvailable = false;
export interface Plan {
  id: string;
  period: 'monthly' | 'annual';
  price: string;
  pkg: unknown;
}
export async function getPlans(): Promise<Plan[]> {
  return [];
}
export async function buy(_plan: Plan): Promise<boolean> {
  return false;
}
