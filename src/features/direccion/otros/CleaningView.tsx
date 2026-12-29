import { useEffect, useState } from 'react';
import { sbUpdateChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { CLEANING_AREAS, nextCleaningDates } from '../../../domain/cleaning';
import { DNF, MN } from '../../../domain/dates';
import { CLEANING_INTERVAL_DAYS } from '../../../domain/settings';
import { Field } from '../../../shared/Field';

export function CleaningView({ myName, isCEO }: any) {
  const [requests, setRequests] = useState([]);
  const [adding, setAdding] = useState(false);
  const [area, setArea] = useState(CLEANING_AREAS[0]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  function load() {
    sb.from('cleaning_requests')
      .select('*')
      .order('created_at', {
        ascending: false,
      })
      .then(({ data }) => setRequests(data || []));
  }
  useEffect(load, []);
  const upcoming = nextCleaningDates(3);
  const pending = requests.filter((r) => !r.resolved);
  const resolved = requests.filter((r) => r.resolved);
  async function addRequest() {
    if (saving) return;
    setSaving(true);
    const { error } = await sb.from('cleaning_requests').insert({
      area,
      note: note.trim() || null,
      requested_by: myName || '—',
    });
    setSaving(false);
    if (error) {
      alert('No se ha podido avisar: ' + error.message);
      return;
    }
    setAdding(false);
    setNote('');
    setArea(CLEANING_AREAS[0]);
    load();
  }
  async function markResolved(id) {
    if (
      !(await sbUpdateChecked(
        sb
          .from('cleaning_requests')
          .update({
            resolved: true,
          })
          .eq('id', id),
        'marcar como resuelto',
      ))
    )
      return;
    load();
  }
  async function reopen(id) {
    if (
      !(await sbUpdateChecked(
        sb
          .from('cleaning_requests')
          .update({
            resolved: false,
          })
          .eq('id', id),
        'reabrir',
      ))
    )
      return;
    load();
  }
  return (
    <div>
      <div
        className="card"
        style={{
          marginBottom: 14,
        }}
      >
        <h3
          style={{
            marginTop: 0,
          }}
        >
          🧹 Próximas limpiezas
        </h3>
        <p
          style={{
            fontSize: 13,
            color: 'var(--gris)',
            marginTop: -6,
          }}
        >
          Limpieza general cada {CLEANING_INTERVAL_DAYS} días.
        </p>
        {upcoming.map((d, i) => {
          const dd = new Date(d + 'T00:00:00');
          return (
            <div
              key={d}
              style={{
                fontSize: 14,
                padding: '4px 0',
                fontWeight: i === 0 ? 800 : 400,
                color: i === 0 ? 'var(--azul-oscuro)' : 'inherit',
              }}
            >
              {i === 0 ? '➡️ ' : ''}
              {DNF[(dd.getDay() + 6) % 7]} {dd.getDate()} de {MN[dd.getMonth() + 1]}
            </div>
          );
        })}
      </div>
      <div className="card">
        <h3
          style={{
            marginTop: 0,
          }}
        >
          📋 Zonas que necesitan atención
        </h3>
        <p
          style={{
            fontSize: 13,
            color: 'var(--gris)',
            marginTop: -6,
          }}
        >
          Si detectas que una zona necesita más hincapié en la próxima limpieza, márcalo aquí —
          dirección se lo comunica a la persona de la limpieza.
        </p>
        {pending.length === 0 && <div className="empty">Nada pendiente ahora mismo.</div>}
        {pending.map((r) => (
          <div
            key={r.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              padding: '8px 0',
              borderBottom: '1px solid #EEF2F8',
            }}
          >
            <div
              style={{
                fontSize: 13,
              }}
            >
              <b>{r.area}</b>
              {r.note && (
                <span
                  style={{
                    color: 'var(--gris)',
                  }}
                >
                  {' '}
                  — {r.note}
                </span>
              )}
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--gris)',
                }}
              >
                Avisado por {r.requested_by || '—'} ·{' '}
                {new Date(r.created_at).toLocaleDateString('es-ES')}
              </div>
            </div>
            <button
              className="btn-ghost"
              style={{
                padding: '3px 8px',
                fontSize: 11,
              }}
              onClick={() => markResolved(r.id)}
            >
              Ya comunicado ✓
            </button>
          </div>
        ))}
        {!adding ? (
          <button
            className="btn-ghost"
            style={{
              marginTop: 10,
            }}
            onClick={() => setAdding(true)}
          >
            + Avisar de una zona
          </button>
        ) : (
          <div
            style={{
              marginTop: 10,
              background: 'var(--fondo)',
              borderRadius: 10,
              padding: 12,
            }}
          >
            <Field label="Zona">
              <select value={area} onChange={(e) => setArea(e.target.value)}>
                {CLEANING_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Detalle (opcional)">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ej: manchas en la ventana del fondo"
              />
            </Field>
            <div className="row">
              <button className="btn-ghost" onClick={() => setAdding(false)}>
                Cancelar
              </button>
              <button className="btn-primary" disabled={saving} onClick={addRequest}>
                {saving ? 'Guardando…' : 'Avisar'}
              </button>
            </div>
          </div>
        )}
        {resolved.length > 0 && (
          <div
            style={{
              marginTop: 16,
            }}
          >
            <div
              style={{
                fontWeight: 700,
                fontSize: 12,
                color: 'var(--gris)',
                marginBottom: 4,
              }}
            >
              YA COMUNICADAS
            </div>
            {resolved.slice(0, 10).map((r) => (
              <div
                key={r.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '4px 0',
                  fontSize: 12,
                  color: 'var(--gris)',
                }}
              >
                <span>
                  {r.area}
                  {r.note && ` — ${r.note}`}
                </span>
                <button
                  className="btn-ghost"
                  style={{
                    padding: '2px 6px',
                    fontSize: 10,
                  }}
                  onClick={() => reopen(r.id)}
                >
                  Reabrir
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
