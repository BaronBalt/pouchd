import type { Product } from '@/data';
import { formatNumber, type I18nT, type Language } from '@/i18n';

/** Whether a product contains nicotine (and so needs the nicotine warning). */
export const hasNicotine = (p: Pick<Product, 'type'>) => p.type === 'snus' || p.type === 'nicotine';

/** "Nicotine · 6 mg/pouch"; nicotine-free products have no strength to show. */
export function productSubtitle(p: Product, t: I18nT, language: Language) {
  const type = t(`typesShort.${p.type}`);
  if (p.type === 'nicotine_free') return type;
  return `${type} · ${t('product.strength', { mg: formatNumber(p.strengthMg, language) })}`;
}
