import { useEffect, useState } from 'react';
import { sbDeleteChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { CM, CY, MN } from '../../../domain/dates';
import { Field } from '../../../shared/Field';

export function RecurringExpensesManager({ onChanged }) {
  const [savingRE, setSavingRE] = useState(false);
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [confirmMonth, setConfirmMonth] = useState(CM);
  const [confirmYear, setConfirmYear] = useState(CY);
  const [confirmingId, setConfirmingId] = useState(null);
  const [confirmMsg, setConfirmMsg] = useState('');
  function load() {
    sb.from('recurring_expenses')
      .select('*')
      .order('id')
      .then(({ data }) => setItems(data || []));
  }
  useEffect(load, []);
  function monthsToText(arr) {
    return (arr || [])
      .slice()
      .sort((a, b) => a - b)
      .map((m) => MN[m].slice(0, 3))
      .join(', ');
  }
  function parseMonthsText(text) {
    return text
      .split(',')
      .map((s) => parseInt(s.trim()))
      .filter((n) => n >= 1 && n <= 12);
  }
  async function save() {
    const months = parseMonthsText(editing.monthsText);
    if (!editing.concept || !editing.amount || months.length === 0) return;
    if (savingRE) return;
    setSavingRE(true);
    const row = {
      concept: editing.concept,
      amount: parseFloat(editing.amount),
      months,
    };
    const { error } = editing.id
      ? await sb.from('recurring_expenses').update(row).eq('id', editing.id)
      : await sb.from('recurring_expenses').insert(row);
    setSavingRE(false);
    if (error) {
      alert('No se ha podido guardar: ' + error.message);
      return;
    }
    setEditing(null);
    load();
    if (onChanged) onChanged();
  }
  async function remove(id) {
    if (!window.confirm('¿Quitar este gasto recurrente de la estimación?')) return;
    const { error } = await sbDeleteChecked(sb.from('recurring_expenses').delete().eq('id', id));
    if (error) {
      alert('No se ha podido quitar: ' + error.message);
      return;
    }
    load();
    if (onChanged) onChanged();
  }
  async function confirmAsReal(it) {
    if (confirmingId) return;
    setConfirmingId(it.id);
    setConfirmMsg('');
    const { error } = await sb.from('expenses').insert({
      concept: it.concept,
      amount: it.amount,
      month: confirmMonth,
      year: confirmYear,
    });
    setConfirmingId(null);
    if (error) {
      setConfirmMsg('❌ ' + error.message);
      return;
    }
    setConfirmMsg(`✅ Añadido como gasto real de ${MN[confirmMonth]} ${confirmYear}.`);
    if (onChanged) onChanged();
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
        Gastos recurrentes (para la estimación futura)
      </h4>
      <p
        style={{
          fontSize: 12,
          color: 'var(--gris)',
          marginTop: -6,
        }}
      >
        No son gastos reales todavía — son una previsión para el gráfico económico. Cuando el gasto
        real ocurra, confírmalo con un clic para ese mes, sin tener que volver a escribirlo.
      </p>
      <div
        className="row"
        style={{
          marginBottom: 10,
          alignItems: 'flex-end',
        }}
      >
        <div className="col">
          <Field label="Confirmar gastos para el mes">
            <select
              value={confirmMonth}
              onChange={(e) => setConfirmMonth(parseInt(e.target.value))}
            >
              {MN.slice(1).map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="col">
          <Field label="Año">
            <select value={confirmYear} onChange={(e) => setConfirmYear(parseInt(e.target.value))}>
              {[CY - 1, CY, CY + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
      {confirmMsg && (
        <p
          style={{
            fontSize: 13,
          }}
        >
          {confirmMsg}
        </p>
      )}
      {items.map((it) => (
        <div
          key={it.id}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '6px 0',
            borderBottom: '1px solid #EEF2F8',
            fontSize: 13,
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          <span>
            {it.concept} — <b>{it.amount}€/mes</b> ({monthsToText(it.months)})
          </span>
          <span
            className="row"
            style={{
              gap: 4,
            }}
          >
            {(it.months || []).includes(confirmMonth) && (
              <button
                className="btn-secondary"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                }}
                disabled={confirmingId === it.id}
                onClick={() => confirmAsReal(it)}
              >
                {confirmingId === it.id
                  ? 'Guardando…'
                  : `Confirmar ${MN[confirmMonth].slice(0, 3)}`}
              </button>
            )}
            <button
              className="btn-ghost"
              style={{
                padding: '3px 8px',
                fontSize: 11,
              }}
              onClick={() =>
                setEditing({
                  id: it.id,
                  concept: it.concept,
                  amount: it.amount,
                  monthsText: (it.months || []).join(','),
                })
              }
            >
              Editar
            </button>
            <button
              className="btn-ghost"
              style={{
                padding: '3px 8px',
                fontSize: 11,
              }}
              onClick={() => remove(it.id)}
            >
              Quitar
            </button>
          </span>
        </div>
      ))}
      {items.length === 0 && <div className="empty">Sin gastos recurrentes definidos.</div>}
      {!editing ? (
        <button
          className="btn-ghost"
          style={{
            marginTop: 10,
          }}
          onClick={() =>
            setEditing({
              concept: '',
              amount: '',
              monthsText: '',
            })
          }
        >
          + Añadir gasto recurrente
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
          <Field label="Concepto">
            <input
              value={editing.concept}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  concept: e.target.value,
                })
              }
            />
          </Field>
          <Field label="Importe mensual (€)">
            <input
              type="number"
              value={editing.amount}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  amount: e.target.value,
                })
              }
            />
          </Field>
          <Field label="Meses en que aplica (números 1-12 separados por coma, ej: 10,11,12,1,2,3,4,5)">
            <input
              value={editing.monthsText}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  monthsText: e.target.value,
                })
              }
              placeholder="10,11,12,1,2,3,4,5"
            />
          </Field>
          <div className="row">
            <button className="btn-ghost" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button className="btn-primary" disabled={savingRE} onClick={save}>
              {savingRE ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
