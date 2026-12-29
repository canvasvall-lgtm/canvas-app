import { afterEach, describe, expect, it } from 'vitest';
import * as settings from './settings';

const defaults = {
  standard_enrollment_fee: '10',
  course_start: '2026-09-09',
  course_end: '2027-06-30',
  next_cleaning_date: '2026-09-21',
  cleaning_interval_days: '14',
  iban: 'ES00',
  academy_whatsapp: '34600000000',
};

afterEach(() => settings.applyEditedSettings(defaults));

describe('ajustes', () => {
  it('lo guardado se ve en toda la app y lo que falta conserva su valor', () => {
    settings.applyStoredSettings([
      { key: 'course_start', value: '2027-09-08' },
      { key: 'iban', value: '' },
    ]);
    expect(settings.COURSE_START).toBe('2027-09-08');
    expect(settings.COURSE_START_YEAR).toBe(2027);
    expect(settings.IBAN).not.toBe('');
    expect(settings.CLEANING_INTERVAL_DAYS).toBe(14);
  });
  it('al editar, una matrícula vacía es 0 y un intervalo vacío vuelve a 14', () => {
    settings.applyEditedSettings({
      ...defaults,
      standard_enrollment_fee: '',
      cleaning_interval_days: '',
    });
    expect(settings.STANDARD_ENROLLMENT_FEE).toBe(0);
    expect(settings.CLEANING_INTERVAL_DAYS).toBe(14);
  });
});
