/** Türkçe: 1250 → 1,2 B, 1200000 → 1,2 Mn. İngilizce: 1.2K / 1.2M. */
export function formatCompactCount(value: number, locale: string): string {
  const n = Math.max(0, Math.round(value));
  const tr = !locale.startsWith('en');
  if (n < 1000) {
    return String(n);
  }
  const million = n >= 1_000_000;
  const scaled = million ? n / 1_000_000 : n / 1000;
  const rounded = Math.round(scaled * 10) / 10;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1).replace('.', tr ? ',' : '.');
  if (million) {
    return `${text} ${tr ? 'Mn' : 'M'}`;
  }
  return `${text} ${tr ? 'B' : 'K'}`;
}
