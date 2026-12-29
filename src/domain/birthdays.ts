import { roundMoney } from './money';

export function tierPriceFor(t: any, numChildren: any) {
  const n = parseInt(numChildren) || 0;
  if (n >= 5 && n <= 7) return t.price_tier1;
  if (n >= 8 && n <= 10) return t.price_tier2;
  if (n >= 11 && n <= 12) return t.price_tier3;
  return null;
}

export function computeBirthdayTotal(t: any, numChildren: any, numAdolescents: any) {
  if (!t) return 0;
  const perChild = tierPriceFor(t, numChildren);
  if (perChild == null) return 0;
  const base = perChild * (parseInt(numChildren) || 0);
  const supp = (t.adolescent_supplement || 0) * (parseInt(numAdolescents) || 0);
  return Math.round((base + supp) * 100) / 100;
}

export function perChildLabel(e: any, total: number) {
  const n = parseInt(e.num_children) || 0;
  return n > 0 && total > 0 ? ` (${roundMoney(total / n)}€/niño)` : '';
}
