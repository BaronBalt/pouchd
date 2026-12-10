import { requireOptionalNativeModule } from 'expo';

/**
 * Alternate home-screen icons (a Plus perk). The native module only exists in our own
 * builds, not in Expo Go or on the web, so everything here checks for it first.
 */
export const APP_ICONS = ['Dark', 'Purple', 'Blue', 'Orange'] as const;
export type AppIcon = (typeof APP_ICONS)[number];

const native = requireOptionalNativeModule('ExpoAlternateAppIcons');

export const appIconsSupported: boolean = !!native?.supportsAlternateIcons;

/** null is the default icon. */
export function currentAppIcon(): AppIcon | null {
  if (!appIconsSupported) return null;
  const name = native!.getAppIconName?.() as string | null | undefined;
  return (APP_ICONS as readonly string[]).includes(name ?? '') ? (name as AppIcon) : null;
}

export async function setAppIcon(icon: AppIcon | null) {
  if (!appIconsSupported) return;
  await native!.setAlternateAppIcon(icon);
}
