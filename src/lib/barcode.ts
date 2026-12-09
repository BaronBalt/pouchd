/**
 * Turns a scanned code into the form it's stored in, or null when it isn't a valid
 * product code. Cans carry EAN-13 (sometimes EAN-8 or UPC-A); a UPC-A is stored as the
 * equivalent EAN-13 and a GTIN-14 with a leading zero as EAN-13, so every phone and
 * scanner agrees on one form. The check digit is verified to reject misreads.
 */
export function normalizeBarcode(raw: string): string | null {
  let code = raw.replace(/\D/g, '');
  if (code.length === 12) code = `0${code}`;
  if (code.length === 14 && code.startsWith('0')) code = code.slice(1);
  if (![8, 13, 14].includes(code.length)) return null;
  return hasValidCheckDigit(code) ? code : null;
}

function hasValidCheckDigit(code: string) {
  const digits = code.split('').map(Number);
  const check = digits.pop()!;
  // From the right, digits alternate weights 3 and 1.
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}
