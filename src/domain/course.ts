import { CM, CY, NOW, toLocalISO, todayISO } from './dates';
import { COURSE_END, COURSE_START, COURSE_START_YEAR } from './settings';

export function monthsCoveredFrom(year: number, month: number, count: number) {
  const list: { year: number; month: number }[] = [];
  let y = year,
    m = month;
  for (let i = 0; i < count; i++) {
    list.push({
      year: y,
      month: m,
    });
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return list;
}

export const SCHOOL_CLOSURES = [
  {
    start: '2026-09-08',
    end: '2026-09-08',
    label: 'Ntra. Sra. de San Lorenzo (festivo local de Valladolid)',
  },
  {
    start: '2026-10-12',
    end: '2026-10-12',
    label: 'Fiesta Nacional de España',
  },
  {
    start: '2026-10-30',
    end: '2026-10-30',
    label: 'Día del Docente (no lectivo)',
  },
  {
    start: '2026-11-02',
    end: '2026-11-02',
    label: 'Todos los Santos (traslado)',
  },
  {
    start: '2026-12-07',
    end: '2026-12-08',
    label: 'Puente de la Constitución / Inmaculada',
  },
  {
    start: '2026-12-23',
    end: '2027-01-10',
    label: 'Vacaciones de Navidad',
  },
  {
    start: '2027-02-08',
    end: '2027-02-09',
    label: 'Carnaval (no lectivo)',
  },
  {
    start: '2027-03-20',
    end: '2027-03-30',
    label: 'Vacaciones de Semana Santa',
  },
  {
    start: '2027-04-23',
    end: '2027-04-23',
    label: 'Día de Castilla y León',
  },
  {
    start: '2027-05-13',
    end: '2027-05-13',
    label: 'San Pedro Regalado (festivo local de Valladolid)',
  },
];

export const SCHOOL_MONTHS = monthsCoveredFrom(COURSE_START_YEAR, 9, 10);

export const TRIMESTRE_BLOCKS = [
  SCHOOL_MONTHS.slice(0, 4),
  SCHOOL_MONTHS.slice(4, 7),
  SCHOOL_MONTHS.slice(7, 10),
];

export function isSchoolDay(dateStr: string) {
  if (dateStr < COURSE_START || dateStr > COURSE_END) return false;
  return !SCHOOL_CLOSURES.some((c) => dateStr >= c.start && dateStr <= c.end);
}

export function closureLabelFor(dateStr: string) {
  const c = SCHOOL_CLOSURES.find((cc) => dateStr >= cc.start && dateStr <= cc.end);
  return c ? c.label : null;
}

export function nextClosure(fromDate: string) {
  const upcoming = SCHOOL_CLOSURES.filter((c) => c.end >= fromDate).sort((a, b) =>
    a.start.localeCompare(b.start),
  );
  return upcoming[0] || null;
}

export function nextOccurrences(dayOfWeek: number, count = 3, minDate?: string | null) {
  const dates: string[] = [];
  const effectiveMin = minDate && minDate > COURSE_START ? minDate : COURSE_START;
  const startFrom = todayISO < effectiveMin ? effectiveMin + 'T00:00:00' : NOW.toISOString();
  let d = new Date(startFrom);
  d.setHours(0, 0, 0, 0);
  for (let i = 0; i < 200 && dates.length < count; i++) {
    const dow = ((d.getDay() + 6) % 7) + 1;
    const ds = toLocalISO(d);
    if (dow === dayOfWeek && isSchoolDay(ds)) dates.push(ds);
    d.setDate(d.getDate() + 1);
  }
  return dates;
}

export function courseAwareNow() {
  const y = todayISO < COURSE_START ? COURSE_START_YEAR : CY;
  const m = todayISO < COURSE_START ? parseInt(COURSE_START.slice(5, 7)) : CM;
  return {
    year: y,
    month: m,
  };
}

export function datesInMonthForWeekday(
  year: number,
  month: number,
  dayOfWeek: number,
  minDateISO?: string | null,
) {
  const dates: string[] = [];
  const daysInMonth = new Date(year, month, 0).getDate();
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month - 1, day);
    const jsDow = d.getDay();
    const ourDow = jsDow === 0 ? 7 : jsDow;
    if (ourDow !== dayOfWeek) continue;
    const iso = toLocalISO(d);
    if (minDateISO && iso < minDateISO) continue;
    if (!isSchoolDay(iso)) continue;
    dates.push(iso);
  }
  return dates;
}
