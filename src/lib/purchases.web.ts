// The website only shows the privacy policy and terms; there is nothing to buy there.
export const purchasesAvailable = false;
export interface Plan {
  id: string;
  period: 'monthly' | 'annual';
  price: string;
  pkg: unknown;
}
export async function identifyPurchaser(_userId: string) {}
export async function forgetPurchaser() {}
export async function getPlans(): Promise<Plan[]> {
  return [];
}
export async function buy(_plan: Plan): Promise<boolean> {
  return false;
}
export async function restore(): Promise<boolean> {
  return false;
}
export async function manageSubscriptionUrl(): Promise<string | null> {
  return null;
}
