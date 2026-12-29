export let STANDARD_ENROLLMENT_FEE = 10;

export let COURSE_START = '2026-09-09';

export let COURSE_END = '2027-06-30';

export let NEXT_CLEANING_DATE = '2026-09-21';

export let CLEANING_INTERVAL_DAYS = 14;

export let COURSE_START_YEAR = parseInt(COURSE_START.slice(0, 4));

export let IBAN = 'ES48 0182 1605 5802 0164 4508';

export let ACADEMY_WHATSAPP = '34628458791';

/** Fila de la tabla `app_settings` */
export interface SettingRow {
  key: string;
  value: string;
}

/** Valores tal como se escriben en Dirección → Otros → Configuración */
export interface EditedSettings {
  standard_enrollment_fee: string;
  course_start: string;
  course_end: string;
  next_cleaning_date: string;
  cleaning_interval_days: string;
  iban: string;
  academy_whatsapp: string;
}

// Los `export let` de arriba son enlaces vivos: quien los importa ve el valor nuevo, pero solo este
// fichero puede cambiarlos. Por eso los cambios pasan siempre por estas dos funciones.

/** Al arrancar: aplica lo guardado en la base de datos. Lo vacío o ausente conserva el valor por defecto */
export function applyStoredSettings(rows: SettingRow[]): void {
  const s: Record<string, string> = {};
  rows.forEach((row) => (s[row.key] = row.value));
  if (s.standard_enrollment_fee) STANDARD_ENROLLMENT_FEE = parseFloat(s.standard_enrollment_fee);
  if (s.course_start) {
    COURSE_START = s.course_start;
    COURSE_START_YEAR = parseInt(s.course_start.slice(0, 4));
  }
  if (s.course_end) COURSE_END = s.course_end;
  if (s.next_cleaning_date) NEXT_CLEANING_DATE = s.next_cleaning_date;
  if (s.cleaning_interval_days) CLEANING_INTERVAL_DAYS = parseInt(s.cleaning_interval_days);
  if (s.iban) IBAN = s.iban;
  if (s.academy_whatsapp) ACADEMY_WHATSAPP = s.academy_whatsapp;
}

/** Al guardar en Configuración: aplica los valores escritos sin recargar la app */
export function applyEditedSettings(values: EditedSettings): void {
  STANDARD_ENROLLMENT_FEE = parseFloat(values.standard_enrollment_fee) || 0;
  COURSE_START = values.course_start;
  COURSE_START_YEAR = parseInt(values.course_start.slice(0, 4));
  COURSE_END = values.course_end;
  NEXT_CLEANING_DATE = values.next_cleaning_date;
  CLEANING_INTERVAL_DAYS = parseInt(values.cleaning_interval_days) || 14;
  IBAN = values.iban;
  ACADEMY_WHATSAPP = values.academy_whatsapp;
}
