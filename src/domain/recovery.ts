import { addDaysISO, toLocalISO } from './dates';

export const MIN_GROUP_FOR_RECOVERY = 2; // una clase con menos inscritos fijos no se ofrece para recuperar

export const MAX_RECOVERY_WEEK_OFFSET = 1; // solo se puede recuperar en la semana en curso (0) o la siguiente (1)

// ===== Créditos de recuperación: válidos 30 días desde la falta =====
/** Una recuperación pendiente: vale para clases entre las dos fechas, ambas incluidas */
export interface RecoveryCredit {
  from: string;
  until: string;
}

export const RECOVERY_VALID_DAYS = 30;

// Cada mes con faltas da 1 crédito (como antes). Vale desde el día 1 de ese mes
// hasta 30 días después de la primera falta del mes. Los créditos manuales de
// dirección valen en su mes y 30 días más tras acabar el mes.
export function buildRecoveryCredits(
  cancellations: { session_date: string }[] | null,
  manualCredits: { year: number; month: number; amount: number }[] | null,
): RecoveryCredit[] {
  const credits: RecoveryCredit[] = [];
  const firstByMonth: Record<string, string> = {};
  (cancellations || []).forEach((c) => {
    const ym = c.session_date.slice(0, 7);
    if (!firstByMonth[ym] || c.session_date < firstByMonth[ym]) firstByMonth[ym] = c.session_date;
  });
  Object.keys(firstByMonth).forEach((ym) => {
    credits.push({
      from: ym + '-01',
      until: addDaysISO(firstByMonth[ym], RECOVERY_VALID_DAYS),
    });
  });
  (manualCredits || []).forEach((mc) => {
    const amount = Math.max(0, mc.amount || 0);
    const first = mc.year + '-' + String(mc.month).padStart(2, '0') + '-01';
    const lastDay = toLocalISO(new Date(mc.year, mc.month, 0));
    for (let k = 0; k < amount; k++)
      credits.push({
        from: first,
        until: addDaysISO(lastDay, RECOVERY_VALID_DAYS),
      });
  });
  return credits;
}

// Reparte las recuperaciones ya reservadas entre los créditos (primero los que antes caducan).
// Devuelve qué créditos quedan sin usar y cuántas recuperaciones han encontrado crédito.
export function matchRecoveries(credits: RecoveryCredit[], recDates: string[]) {
  const used = credits.map(() => false);
  let matched = 0;
  [...recDates].sort().forEach((d) => {
    let best = -1;
    credits.forEach((c, idx) => {
      if (used[idx] || d < c.from || d > c.until) return;
      if (best === -1 || c.until < credits[best].until) best = idx;
    });
    if (best !== -1) {
      used[best] = true;
      matched++;
    }
  });
  return {
    used,
    matched,
  };
}

// ¿Queda crédito para recuperar en la fecha dateStr?
export function creditsAvailableAt(credits: RecoveryCredit[], recDates: string[], dateStr: string) {
  const before = matchRecoveries(credits, recDates).matched;
  const after = matchRecoveries(credits, [...recDates, dateStr]).matched;
  return after > before ? 1 : 0;
}

// Créditos que todavía se pueden usar (no caducados) y no están ya gastados.
export function creditsStillAvailable(
  credits: RecoveryCredit[],
  recDates: string[],
  todayStr: string,
) {
  const { used } = matchRecoveries(credits, recDates);
  return credits.filter((c, idx) => !used[idx] && c.until >= todayStr).length;
}
