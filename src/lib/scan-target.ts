import type { Href } from 'expo-router';

/** Where a scan leads: the check-in form (from the check-in tab) or the product page. */
export type ScanThen = 'checkin' | 'product';

/** The screen to open for a scanned product. `code` lets it offer "Wrong product?". */
export function scanTarget(then: ScanThen | undefined, productId: string, code: string): Href {
  return then === 'checkin'
    ? { pathname: '/check-in/new/[productId]', params: { productId, via: 'tab', barcode: code } }
    : { pathname: '/product/[id]', params: { id: productId, barcode: code } };
}
