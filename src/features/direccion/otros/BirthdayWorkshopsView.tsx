import { useEffect, useState } from 'react';
import { sbDeleteChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { computeBirthdayTotal, perChildLabel } from '../../../domain/birthdays';
import { todayISO } from '../../../domain/dates';
import { roundMoney } from '../../../domain/money';
import { TEACHERS } from '../../../domain/teachers';
import { Field } from '../../../shared/Field';
import { BirthdayWorkshopTypesManager } from './BirthdayWorkshopTypesManager';

export function BirthdayWorkshopsView() {
  const [types, setTypes] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [savingBooking, setSavingBooking] = useState(false);
  const [editing, setEditing] = useState(null);
  function load() {
    sb.from('birthday_workshop_types')
      .select('*')
      .order('sort_order')
      .then(({ data }) => setTypes(data || []));
    sb.from('birthday_workshops')
      .select('*')
      .order('event_date')
      .then(({ data }) => setBookings(data || []));
  }
  useEffect(load, []);
  function computedTotal(e) {
    const t = types.find((tt) => tt.id === parseInt(e.workshop_type_id));
    return computeBirthdayTotal(t, e.num_children, e.num_adolescents);
  }
  async function save() {
    if (savingBooking) return;
    setSavingBooking(true);
    const total =
      editing.total_price_override !== '' && editing.total_price_override != null
        ? parseFloat(editing.total_price_override)
        : computedTotal(editing);
    const row = {
      event_date: editing.event_date,
      num_children: parseInt(editing.num_children) || 0,
      num_adolescents: parseInt(editing.num_adolescents) || 0,
      children_age: editing.children_age || null,
      workshop_type_id: editing.workshop_type_id ? parseInt(editing.workshop_type_id) : null,
      total_price: total,
      teacher: editing.teacher || null,
      deposit_amount: parseFloat(editing.deposit_amount) || 0,
      deposit_paid: !!editing.deposit_paid,
      remainder_paid: !!editing.remainder_paid,
      contact_name: editing.contact_name || null,
      contact_phone: editing.contact_phone || null,
      notes: editing.notes || null,
    };
    if (editing.id) {
      const { error } = await sb.from('birthday_workshops').update(row).eq('id', editing.id);
      setSavingBooking(false);
      if (error) {
        alert('No se ha podido guardar: ' + error.message);
        return;
      }
    } else {
      const { error } = await sb.from('birthday_workshops').insert(row);
      setSavingBooking(false);
      if (error) {
        alert('No se ha podido guardar: ' + error.message);
        return;
      }
    }
    setEditing(null);
    load();
  }
  async function remove(id) {
    if (!window.confirm('¿Borrar esta reserva de cumpleaños?')) return;
    const { error } = await sbDeleteChecked(sb.from('birthday_workshops').delete().eq('id', id));
    if (error) {
      alert('No se ha podido borrar: ' + error.message);
      return;
    }
    load();
  }
  const upcoming = bookings.filter((b) => b.event_date >= todayISO);
  const past = bookings.filter((b) => b.event_date < todayISO);
  const [showPast, setShowPast] = useState(false);
  function bookingCard(b) {
    const t = types.find((tt) => tt.id === b.workshop_type_id);
    const remainder = Math.max(0, (b.total_price || 0) - (b.deposit_amount || 0));
    return (
      <div
        key={b.id}
        className="card"
        style={{
          marginBottom: 10,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          <div>
            <b>{b.event_date}</b> — {t?.name || 'Tipo sin definir'} · {b.num_children} niños{' '}
            {b.children_age && `(${b.children_age})`}
            <div
              style={{
                fontSize: 12,
                color: 'var(--gris)',
              }}
            >
              {b.contact_name} · {b.contact_phone} {b.teacher && `· Profesora: ${b.teacher}`}
            </div>
          </div>
          <div
            className="row"
            style={{
              gap: 6,
            }}
          >
            <button
              className="btn-ghost"
              style={{
                padding: '4px 10px',
                fontSize: 12,
              }}
              onClick={() =>
                setEditing({
                  ...b,
                  total_price_override: b.total_price,
                })
              }
            >
              Editar
            </button>
            <button
              className="btn-ghost"
              style={{
                padding: '4px 10px',
                fontSize: 12,
                color: 'var(--rojo)',
              }}
              onClick={() => remove(b.id)}
            >
              Borrar
            </button>
          </div>
        </div>
        <div
          style={{
            fontSize: 13,
            marginTop: 6,
          }}
        >
          Total: <b>{b.total_price}€</b>
          {b.num_children > 0 && b.total_price > 0 && (
            <span>
              {' '}
              (<b>{roundMoney(b.total_price / b.num_children)}€/niño</b>)
            </span>
          )}{' '}
          — Señal: {b.deposit_amount}€{' '}
          {b.deposit_paid ? (
            <span className="badge badge-ok">Pagada</span>
          ) : (
            <span className="badge badge-bad">Pendiente</span>
          )}{' '}
          · {'Resto ('}
          {remainder}€):{' '}
          {b.remainder_paid ? (
            <span className="badge badge-ok">Pagado</span>
          ) : (
            <span className="badge badge-bad">Pendiente</span>
          )}
          {b.teacher && (
            <span
              style={{
                color: 'var(--gris)',
              }}
            >
              {b.teacher === 'Laura'
                ? ' · 100% para CANVAS'
                : ` · Para la profesora (${Math.round((b.revenue_share_pct != null ? b.revenue_share_pct : 0.75) * 100)}%): ${Math.round(b.total_price * (b.revenue_share_pct != null ? b.revenue_share_pct : 0.75) * 100) / 100}€`}
            </span>
          )}
        </div>
        {b.notes && (
          <div
            style={{
              fontSize: 12,
              color: 'var(--gris)',
              marginTop: 4,
            }}
          >
            {b.notes}
          </div>
        )}
      </div>
    );
  }
  return (
    <div>
      <div
        className="card"
        style={{
          marginBottom: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <h4
            style={{
              margin: 0,
            }}
          >
            📅 Reservas de cumpleaños
          </h4>
          <button
            className="btn-primary"
            style={{
              padding: '6px 12px',
              fontSize: 12,
            }}
            onClick={() =>
              setEditing({
                event_date: todayISO,
                num_children: '',
                num_adolescents: '',
                children_age: '',
                workshop_type_id: types[0]?.id || '',
                teacher: '',
                deposit_amount: '',
                deposit_paid: false,
                remainder_paid: false,
                contact_name: '',
                contact_phone: '',
                notes: '',
                total_price_override: '',
              })
            }
          >
            + Nueva reserva
          </button>
        </div>
      </div>
      {upcoming.length === 0 && (
        <div className="empty">No hay reservas de cumpleaños próximas.</div>
      )}
      {upcoming.map(bookingCard)}
      {past.length > 0 && (
        <div
          style={{
            marginTop: 10,
          }}
        >
          <button className="btn-ghost" onClick={() => setShowPast((s) => !s)}>
            {showPast ? 'Ocultar' : 'Ver'} reservas pasadas ({past.length})
          </button>
          {showPast && past.map(bookingCard)}
        </div>
      )}
      <div
        style={{
          marginTop: 18,
        }}
      >
        <BirthdayWorkshopTypesManager types={types} onChanged={load} />
      </div>
      {editing && (
        <div className="modal-bg" onClick={() => setEditing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3
              style={{
                marginTop: 0,
              }}
            >
              {editing.id ? 'Editar' : 'Nueva'} reserva de cumpleaños
            </h3>
            <Field label="Fecha del evento">
              <input
                type="date"
                value={editing.event_date}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    event_date: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Nombre de contacto">
              <input
                value={editing.contact_name}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    contact_name: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Teléfono de contacto">
              <input
                value={editing.contact_phone}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    contact_phone: e.target.value,
                  })
                }
              />
            </Field>
            <div className="row">
              <div className="col">
                <Field label="Número de niños">
                  <input
                    type="number"
                    value={editing.num_children}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        num_children: e.target.value,
                      })
                    }
                  />
                </Field>
              </div>
              <div className="col">
                <Field label="De ellos, adolescentes (menú +4€/persona)">
                  <input
                    type="number"
                    value={editing.num_adolescents || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        num_adolescents: e.target.value,
                      })
                    }
                  />
                </Field>
              </div>
              <div className="col">
                <Field label="Edad de los niños">
                  <input
                    value={editing.children_age}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        children_age: e.target.value,
                      })
                    }
                    placeholder="Ej: 6-8 años"
                  />
                </Field>
              </div>
            </div>
            <Field label="Tipo de taller">
              <select
                value={editing.workshop_type_id || ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    workshop_type_id: e.target.value,
                  })
                }
              >
                <option value="">—</option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label={`Precio total (€) — calculado: ${computedTotal(editing)}€${perChildLabel(editing, computedTotal(editing))}, cámbialo si hace falta`}
            >
              <input
                type="number"
                value={editing.total_price_override}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    total_price_override: e.target.value,
                  })
                }
                placeholder={String(computedTotal(editing))}
              />
              {(() => {
                const eff =
                  editing.total_price_override !== '' && editing.total_price_override != null
                    ? parseFloat(editing.total_price_override)
                    : computedTotal(editing);
                const n = parseInt(editing.num_children) || 0;
                return n > 0 && eff > 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--gris)', marginTop: 4 }}>
                    Precio por niño con este total: <b>{roundMoney(eff / n)}€</b>
                  </div>
                ) : null;
              })()}
            </Field>
            <Field label="Profesora asignada">
              <select
                value={editing.teacher || ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    teacher: e.target.value,
                  })
                }
              >
                <option value="">—</option>
                {[...TEACHERS, 'Laura'].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field
              label={`Importe de la señal (€) — el 50% serían ${Math.round(computedTotal(editing) * 0.5 * 100) / 100}€`}
            >
              <input
                type="number"
                value={editing.deposit_amount}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    deposit_amount: e.target.value,
                  })
                }
              />
            </Field>
            <div className="row">
              <label
                className="row"
                style={{
                  gap: 6,
                  alignItems: 'center',
                }}
              >
                <input
                  type="checkbox"
                  checked={!!editing.deposit_paid}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      deposit_paid: e.target.checked,
                    })
                  }
                />{' '}
                Señal pagada
              </label>
              <label
                className="row"
                style={{
                  gap: 6,
                  alignItems: 'center',
                }}
              >
                <input
                  type="checkbox"
                  checked={!!editing.remainder_paid}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      remainder_paid: e.target.checked,
                    })
                  }
                />{' '}
                Resto pagado
              </label>
            </div>
            <Field label="Notas">
              <input
                value={editing.notes}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    notes: e.target.value,
                  })
                }
              />
            </Field>
            <div className="row">
              <button className="btn-ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button className="btn-primary" disabled={savingBooking} onClick={save}>
                {savingBooking ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
