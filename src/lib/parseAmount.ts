/**
 * Parses a typed amount. Accepts both decimal styles: 3.50, 3,50, 1,234.56 and 1.234,56.
 * A separator followed by exactly three digits is read as a thousands separator.
 * Returns null for anything that isn't a positive amount.
 */
export function parseAmount(input: string): number | null {
  const s = input.replace(/[\s']/g, '');
  const match = /^(\d+|\d{1,3}(?:,\d{3})+|\d{1,3}(?:\.\d{3})+)?(?:[.,](\d{1,2}))?$/.exec(s);
  if (!match || (!match[1] && !match[2])) return null;
  const whole = match[1] ?? '0';
  // 0.125 is a typo, not 125
  if (/[.,]/.test(whole) && whole.startsWith('0')) return null;
  // The same separator can't mean both thousands and decimals (1.234.56)
  const grouping = /[.,]/.exec(whole)?.[0];
  if (grouping && match[2] && s[s.length - match[2].length - 1] === grouping) return null;
  const value = Number(`${whole.replace(/[.,]/g, '')}.${match[2] ?? '0'}`);
  return Number.isFinite(value) && value > 0 ? value : null;
}
