import { useState } from 'react';
import { sb } from '../../core/supabase';
import { ageFromBirthdate } from '../../domain/dates';
import { Field } from '../../shared/Field';

export function MyContactDataView({ profile }) {
  const [f, setF] = useState({
    guardian_name: profile.guardian_name || '',
    guardian_phone: profile.guardian_phone || '',
    guardian_email: profile.guardian_email || '',
    preferred_payment_method: profile.preferred_payment_method || 'transferencia',
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const age = profile.birthdate ? ageFromBirthdate(profile.birthdate) : null;
  const isMinor = age !== null && age < 18;
  async function save() {
    setSaving(true);
    setMsg('');
    const { error } = await sb
      .from('profiles')
      .update({
        guardian_name: f.guardian_name.trim() || null,
        guardian_phone: f.guardian_phone.trim(),
        guardian_email: f.guardian_email.trim() || null,
        preferred_payment_method: f.preferred_payment_method,
      })
      .eq('id', profile.id);
    setSaving(false);
    setMsg(error ? '❌ ' + error.message : '✅ Datos actualizados.');
  }
  return (
    <div className="card">
      <h3
        style={{
          marginTop: 0,
        }}
      >
        Mis datos de contacto
      </h3>
      <p
        style={{
          fontSize: 12,
          color: 'var(--gris)',
          marginTop: -6,
        }}
      >
        Tu nombre y fecha de nacimiento no se pueden cambiar aquí — si hay un error, escríbenos a la
        academia.
      </p>
      {isMinor && (
        <Field label="Nombre del adulto responsable">
          <input
            value={f.guardian_name}
            onChange={(e) =>
              setF({
                ...f,
                guardian_name: e.target.value,
              })
            }
          />
        </Field>
      )}
      <Field label={isMinor ? 'Teléfono del adulto responsable' : 'Tu teléfono de contacto'}>
        <input
          value={f.guardian_phone}
          onChange={(e) =>
            setF({
              ...f,
              guardian_phone: e.target.value,
            })
          }
        />
      </Field>
      <Field label="Email de contacto">
        <input
          value={f.guardian_email}
          onChange={(e) =>
            setF({
              ...f,
              guardian_email: e.target.value,
            })
          }
        />
      </Field>
      <Field label="Forma de pago preferida">
        <select
          value={f.preferred_payment_method}
          onChange={(e) =>
            setF({
              ...f,
              preferred_payment_method: e.target.value,
            })
          }
        >
          <option value="transferencia">Transferencia</option>
          <option value="efectivo">Efectivo</option>
        </select>
      </Field>
      <p
        style={{
          fontSize: 12,
          color: 'var(--gris)',
        }}
      >
        Para cambiar la periodicidad de tu cuota (mensual/trimestral/curso completo), ve a la
        pestaña "Pagos".
      </p>
      {msg && (
        <p
          style={{
            fontSize: 13,
          }}
        >
          {msg}
        </p>
      )}
      <button className="btn-primary" disabled={saving} onClick={save}>
        {saving ? 'Guardando…' : 'Guardar cambios'}
      </button>
    </div>
  );
}
