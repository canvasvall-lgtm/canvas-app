import { useEffect, useState } from 'react';
import { sbDeleteChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { DNF, todayISO } from '../../../domain/dates';
import { TEACHERS } from '../../../domain/teachers';
import { Field } from '../../../shared/Field';

export function SubstitutionsManager({ groups }) {
  const [overrides, setOverrides] = useState([]);
  const [adding, setAdding] = useState(false);
  const [groupId, setGroupId] = useState('');
  const [date, setDate] = useState(todayISO);
  const [substitute, setSubstitute] = useState(TEACHERS[0]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  function load() {
    sb.from('session_teacher_overrides')
      .select('*')
      .gte('session_date', todayISO)
      .order('session_date')
      .then(({ data }) => setOverrides(data || []));
  }
  useEffect(load, []);
  async function save() {
    if (!groupId) {
      setMsg('Elige una clase.');
      return;
    }
    setSaving(true);
    setMsg('');
    const { error } = await sb.from('session_teacher_overrides').upsert(
      {
        group_id: parseInt(groupId),
        session_date: date,
        substitute_teacher: substitute,
        created_by: 'dirección',
      },
      {
        onConflict: 'group_id,session_date',
      },
    );
    setSaving(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setAdding(false);
    setGroupId('');
    load();
  }
  async function remove(id) {
    if (!window.confirm('¿Quitar esta sustitución?')) return;
    const { error } = await sbDeleteChecked(
      sb.from('session_teacher_overrides').delete().eq('id', id),
    );
    if (error) {
      alert('No se ha podido quitar: ' + error.message);
      return;
    }
    load();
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
        🔄 Sustituciones
      </h4>
      <p
        style={{
          fontSize: 12,
          color: 'var(--gris)',
          marginTop: -6,
        }}
      >
        Para cuando una profesora sustituye a otra en una clase concreta un día concreto. La
        sustituta verá esa clase ese día y el pago se le atribuirá a ella.
      </p>
      {overrides.map((o) => {
        const g = groups.find((gg) => gg.id === o.group_id);
        return (
          <div
            key={o.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '6px 0',
              borderBottom: '1px solid #EEF2F8',
              fontSize: 13,
            }}
          >
            <span>
              {o.session_date} — {g?.name || 'Clase'} ({g?.time_start}, normalmente {g?.teacher}) →
              sustituye <b>{o.substitute_teacher}</b>
            </span>
            <button
              className="btn-ghost"
              style={{
                padding: '3px 8px',
                fontSize: 11,
              }}
              onClick={() => remove(o.id)}
            >
              Quitar
            </button>
          </div>
        );
      })}
      {overrides.length === 0 && <div className="empty">Sin sustituciones programadas.</div>}
      {!adding ? (
        <button
          className="btn-ghost"
          style={{
            marginTop: 10,
          }}
          onClick={() => setAdding(true)}
        >
          + Añadir sustitución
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
          <Field label="Clase">
            <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
              <option value="">Elige una clase…</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {DNF[g.day - 1]} {g.time_start} · {g.name} · {g.teacher}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Fecha">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Profesora sustituta">
            <select value={substitute} onChange={(e) => setSubstitute(e.target.value)}>
              {TEACHERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
          {msg && (
            <p
              style={{
                fontSize: 13,
                color: 'var(--rojo)',
              }}
            >
              {msg}
            </p>
          )}
          <div className="row">
            <button
              className="btn-ghost"
              onClick={() => {
                setAdding(false);
                setMsg('');
              }}
            >
              Cancelar
            </button>
            <button className="btn-primary" disabled={saving} onClick={save}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
