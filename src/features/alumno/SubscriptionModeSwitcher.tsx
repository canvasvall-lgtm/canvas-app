import { useState } from 'react';
import { sb } from '../../core/supabase';
import { SCHOOL_MONTHS, courseAwareNow } from '../../domain/course';
import { MN } from '../../domain/dates';
import {
  FLEX_MONTHLY_FEE,
  FLEX_MONTHLY_SESSIONS,
  newStudentEnrollmentFee,
} from '../../domain/fees';
import { Field } from '../../shared/Field';

export function SubscriptionModeSwitcher({ profile, onChanged }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const isFlexNow = profile.enrollment_mode === 'flex';
  const newMode = isFlexNow ? 'fixed' : 'flex';
  const canApplyThisMonth = true; // antes solo dejaba aplicar antes del 9/9, con lo que nunca se podía aplicar ya durante el curso
  const now = courseAwareNow();
  const minKey = canApplyThisMonth ? now.year * 12 + now.month : now.year * 12 + now.month + 1;
  const monthOptions = SCHOOL_MONTHS.filter((m) => m.year * 12 + m.month >= minKey);
  const [chosen, setChosen] = useState(null);
  const selected = chosen || monthOptions[0];
  if (profile.pending_enrollment_mode) {
    return (
      <div
        className="card"
        style={{
          marginBottom: 14,
          borderLeft: '4px solid var(--azul-claro)',
        }}
      >
        <h4
          style={{
            marginTop: 0,
          }}
        >
          Cambio de modalidad programado
        </h4>
        <p
          style={{
            fontSize: 13,
          }}
        >
          Vas a pasar a{' '}
          <b>
            {profile.pending_enrollment_mode === 'flex' ? 'suscripción flexible' : 'clase fija'}
          </b>{' '}
          a partir de{' '}
          <b>
            {MN[profile.pending_mode_month]} {profile.pending_mode_year}
          </b>
          . Hasta entonces sigues como estás ahora — no hace falta que hagas nada más.
        </p>
      </div>
    );
  }
  async function confirmChange() {
    if (!selected) return;
    setSaving(true);
    setMsg('');
    const isNow =
      selected.year * 12 + selected.month === now.year * 12 + now.month && canApplyThisMonth;
    if (isNow) {
      const update: any = {
        enrollment_mode: newMode,
        enrollment_start_year: selected.year,
        enrollment_start_month: selected.month,
      };
      if (newMode === 'flex') {
        update.group_id = null;
        update.fee = FLEX_MONTHLY_FEE;
        const enrFee = newStudentEnrollmentFee(profile);
        if (enrFee !== null) {
          update.enrollment_fee = enrFee;
          update.enrollment_fee_paid = false;
        }
        if (!profile.payment_type) update.payment_type = 'monthly';
      }
      const { error } = await sb.from('profiles').update(update).eq('id', profile.id);
      setSaving(false);
      if (error) {
        setMsg('❌ ' + error.message);
        return;
      }
      window.location.reload();
    } else {
      const { error } = await sb
        .from('profiles')
        .update({
          pending_enrollment_mode: newMode,
          pending_mode_year: selected.year,
          pending_mode_month: selected.month,
        })
        .eq('id', profile.id);
      setSaving(false);
      if (error) {
        setMsg('❌ ' + error.message);
        return;
      }
      setOpen(false);
      if (onChanged) onChanged();
    }
  }
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
      }}
    >
      <h4
        style={{
          marginTop: 0,
        }}
      >
        Mi modalidad: {isFlexNow ? 'Suscripción flexible' : 'Clase fija'}
      </h4>
      {!open ? (
        <button className="btn-ghost" onClick={() => setOpen(true)}>
          Cambiar a {isFlexNow ? 'clase fija' : 'suscripción flexible'}
        </button>
      ) : (
        <div>
          <p
            style={{
              fontSize: 13,
              color: 'var(--gris)',
            }}
          >
            {isFlexNow
              ? 'Pasarás a clase fija — tendrás que elegir tu grupo en "Mi clase".'
              : `Pasarás a suscripción flexible (${FLEX_MONTHLY_FEE}€/mes, ${FLEX_MONTHLY_SESSIONS} clases, reservando cada semana). Dejarás tu plaza actual libre.`}
          </p>
          <Field label="¿Desde qué mes quieres empezar con la nueva modalidad?">
            <select
              value={selected ? `${selected.year}-${selected.month}` : ''}
              onChange={(e) => {
                const [y, m] = e.target.value.split('-').map(Number);
                setChosen({
                  year: y,
                  month: m,
                });
              }}
            >
              {monthOptions.map((m) => (
                <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>
                  {MN[m.month]} {m.year}
                </option>
              ))}
            </select>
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
          <div className="row">
            <button className="btn-ghost" onClick={() => setOpen(false)}>
              Cancelar
            </button>
            <button className="btn-primary" disabled={saving} onClick={confirmChange}>
              {saving ? 'Guardando…' : 'Confirmar cambio'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
