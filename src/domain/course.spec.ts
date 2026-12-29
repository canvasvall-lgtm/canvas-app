import { describe, expect, it } from 'vitest';
import { closureLabelFor, datesInMonthForWeekday, isSchoolDay, nextOccurrences } from './course';
import {
  addDaysISO,
  ageFromBirthdate,
  hoursUntil,
  isBirthday,
  toLocalISO,
  todayISO,
} from './dates';

describe('calendario del curso', () => {
  it('los festivos y los días fuera de curso no son lectivos', () => {
    expect(isSchoolDay('2026-10-05')).toBe(true);
    expect(isSchoolDay('2026-10-12')).toBe(false);
    expect(isSchoolDay('2026-08-20')).toBe(false);
    expect(closureLabelFor('2026-12-28')).toBe('Vacaciones de Navidad');
  });
  it('las próximas clases de los lunes se saltan el 12 de octubre', () => {
    expect(nextOccurrences(1, 2)).toEqual(['2026-10-19', '2026-10-26']);
  });
  it('no da clases antes de que empiece el grupo', () => {
    expect(nextOccurrences(3, 1, '2026-11-01')).toEqual(['2026-11-04']);
  });
  it('sesiones de un mes para un día de la semana', () => {
    expect(datesInMonthForWeekday(2026, 10, 1)).toEqual(['2026-10-05', '2026-10-19', '2026-10-26']);
  });
});

describe('fechas', () => {
  it('usan la hora local, también justo después de medianoche', () => {
    expect(todayISO).toBe('2026-10-06');
    expect(toLocalISO(new Date('2026-10-06T22:30:00Z'))).toBe('2026-10-07');
  });
  it('sumar días aguanta el cambio de hora y de mes', () => {
    expect(addDaysISO('2026-10-24', 2)).toBe('2026-10-26');
    expect(addDaysISO('2027-02-27', 2)).toBe('2027-03-01');
  });
  it('edad y cumpleaños', () => {
    expect(ageFromBirthdate('2016-10-06')).toBe(10);
    expect(ageFromBirthdate('2016-10-07')).toBe(9);
    expect(isBirthday('2016-10-06')).toBe(true);
    expect(isBirthday(null)).toBe(false);
  });
  it('horas que faltan para una clase', () => {
    expect(hoursUntil('2026-10-06', '17:00')).toBe(5);
  });
});
