export const DNF = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];

export function weekOfYear(d: Date) {
  const target = new Date(d.getFullYear(), 0, 1);
  const days = Math.floor(((d as any) - (target as any)) / 86400000);
  return Math.floor((days + target.getDay()) / 7);
}

export const MN = [
  '',
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const NOW = new Date();

export const CY = NOW.getFullYear(),
  CM = NOW.getMonth() + 1;

export function toLocalISO(d: Date) {
  const y = d.getFullYear(),
    m = String(d.getMonth() + 1).padStart(2, '0'),
    day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(dateStr: string, n: number) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return toLocalISO(d);
}

export const todayISO = toLocalISO(NOW);

export const isAugustNow = CM === 8;

export function isBirthday(dateStr: string | null | undefined) {
  if (!dateStr) return false;
  const b = new Date(dateStr + 'T00:00:00');
  return b.getDate() === NOW.getDate() && b.getMonth() === NOW.getMonth();
}

export function ageFromBirthdate(dateStr: string | null | undefined) {
  if (!dateStr) return null;
  const b = new Date(dateStr + 'T00:00:00');
  let age = NOW.getFullYear() - b.getFullYear();
  const notYet =
    NOW.getMonth() < b.getMonth() ||
    (NOW.getMonth() === b.getMonth() && NOW.getDate() < b.getDate());
  if (notYet) age--;
  return age;
}

export function sessionDateTime(dateStr: string, timeStr: string) {
  return new Date(dateStr + 'T' + timeStr + ':00');
}

export function hoursUntil(dateStr: string, timeStr: string) {
  return ((sessionDateTime(dateStr, timeStr) as any) - (NOW as any)) / 3600000;
}

export function giftDateES(iso: string | null | undefined) {
  if (!iso) return '';
  try {
    return new Date(iso + 'T00:00:00').toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch (e) {
    return iso;
  }
}

export function addMonthsISO(n: number) {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return toLocalISO(d);
}

export const FEE_MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
