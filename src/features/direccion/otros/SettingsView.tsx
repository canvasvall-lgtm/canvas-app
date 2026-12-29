import { useState } from 'react';
import { sb } from '../../../core/supabase';
import {
  applyEditedSettings,
  ACADEMY_WHATSAPP,
  CLEANING_INTERVAL_DAYS,
  COURSE_END,
  COURSE_START,
  IBAN,
  NEXT_CLEANING_DATE,
  STANDARD_ENROLLMENT_FEE,
} from '../../../domain/settings';
import { Field } from '../../../shared/Field';

export function SettingsView() {
  const [values, setValues] = useState({
    standard_enrollment_fee: String(STANDARD_ENROLLMENT_FEE),
    course_start: COURSE_START,
    course_end: COURSE_END,
    next_cleaning_date: NEXT_CLEANING_DATE,
    cleaning_interval_days: String(CLEANING_INTERVAL_DAYS),
    iban: IBAN,
    academy_whatsapp: ACADEMY_WHATSAPP,
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  function upd(key, val) {
    setValues((v) => ({
      ...v,
      [key]: val,
    }));
  }
  async function save() {
    setSaving(true);
    setMsg('');
    const rows = Object.entries(values).map(([key, value]) => ({
      key,
      value: String(value),
    }));
    const { error } = await sb.from('app_settings').upsert(rows, {
      onConflict: 'key',
    });
    setSaving(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    applyEditedSettings(values);
    setMsg('✅ Guardado y aplicado. Los cambios ya están activos en toda la app.');
  }
  return (
    <div className="card">
      <h3
        style={{
          marginTop: 0,
        }}
      >
        ⚙️ Configuración
      </h3>
      <p
        style={{
          fontSize: 13,
          color: 'var(--gris)',
          marginTop: -6,
        }}
      >
        Estos datos antes estaban escritos directamente en el código — ahora puedes cambiarlos tú
        misma, sin tener que pedírmelo.
      </p>
      <Field label="Fecha de inicio del curso">
        <input
          type="date"
          value={values.course_start}
          onChange={(e) => upd('course_start', e.target.value)}
        />
      </Field>
      <Field label="Fecha de fin del curso">
        <input
          type="date"
          value={values.course_end}
          onChange={(e) => upd('course_end', e.target.value)}
        />
      </Field>
      <Field label="Cuota de matrícula estándar (€)">
        <input
          type="number"
          value={values.standard_enrollment_fee}
          onChange={(e) => upd('standard_enrollment_fee', e.target.value)}
        />
      </Field>
      <Field label="IBAN de la academia">
        <input value={values.iban} onChange={(e) => upd('iban', e.target.value)} />
      </Field>
      <Field label="WhatsApp de la academia (con prefijo, sin +, ej: 34600111222)">
        <input
          value={values.academy_whatsapp}
          onChange={(e) => upd('academy_whatsapp', e.target.value)}
        />
      </Field>
      <Field label="Próxima limpieza general">
        <input
          type="date"
          value={values.next_cleaning_date}
          onChange={(e) => upd('next_cleaning_date', e.target.value)}
        />
      </Field>
      <Field label="Cada cuántos días se repite la limpieza">
        <input
          type="number"
          value={values.cleaning_interval_days}
          onChange={(e) => upd('cleaning_interval_days', e.target.value)}
        />
      </Field>
      {msg && (
        <p
          style={{
            fontSize: 13,
          }}
        >
          {msg}
        </p>
      )}
      <button
        className="btn-primary"
        disabled={saving}
        onClick={save}
        style={{
          marginTop: 8,
        }}
      >
        {saving ? 'Guardando…' : 'Guardar cambios'}
      </button>
    </div>
  );
}
