import { toLocalISO, todayISO } from './dates';
import { CLEANING_INTERVAL_DAYS, NEXT_CLEANING_DATE } from './settings';

export const CLEANING_AREAS = [
  'Ventanas',
  'Zona exterior',
  'Sala clases',
  'Sala talleres',
  'Baño clases',
  'Baño talleres',
  'Suelos',
  'Mesas',
  'Sillas',
];

export function nextCleaningDates(count: number) {
  const dates: string[] = [];
  let d = new Date(NEXT_CLEANING_DATE + 'T00:00:00');
  const today = new Date(todayISO + 'T00:00:00');
  while (d < today) d.setDate(d.getDate() + CLEANING_INTERVAL_DAYS);
  for (let i = 0; i < count; i++) {
    dates.push(toLocalISO(d));
    d = new Date(d);
    d.setDate(d.getDate() + CLEANING_INTERVAL_DAYS);
  }
  return dates;
}
