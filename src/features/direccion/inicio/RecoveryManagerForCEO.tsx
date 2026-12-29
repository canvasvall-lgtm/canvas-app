import { useState } from 'react';
import { sb } from '../../../core/supabase';
import { CM, CY, DNF, MN, todayISO } from '../../../domain/dates';
import { Field } from '../../../shared/Field';

export function RecoveryManagerForCEO({ studentId, studentName, groups }) {
  const [open, setOpen] = useState(false);
  const [creditMonth, setCreditMonth] = useState(CM);
  const [creditYear, setCreditYear] = useState(CY);
  const [savingCredit, setSavingCredit] = useState(false);
  const [bookGroupId, setBookGroupId] = useState('');
  const [bookDate, setBookDate] = useState(todayISO);
  const [savingBooking, setSavingBooking] = useState(false);
  const [msg, setMsg] = useState('');
  async function grantCredit() {
    setSavingCredit(true);
    setMsg('');
    const { error } = await sb.from('manual_recovery_credits').insert({
      student_id: studentId,
      year: creditYear,
      month: creditMonth,
      amount: 1,
      granted_by: 'dirección',
    });
    setSavingCredit(false);
    setMsg(
      error
        ? '❌ ' + error.message
        : `✅ Crédito de recuperación añadido para ${MN[creditMonth]} ${creditYear}.`,
    );
  }
  async function bookForStudent() {
    if (!bookGroupId) {
      setMsg('Elige una clase.');
      return;
    }
    setSavingBooking(true);
    setMsg('');
    const { error } = await sb.from('session_bookings').insert({
      student_id: studentId,
      group_id: parseInt(bookGroupId),
      session_date: bookDate,
      booking_type: 'recovery',
    });
    setSavingBooking(false);
    setMsg(
      error
        ? '❌ ' + error.message
        : `✅ Recuperación reservada para ${studentName} el ${bookDate}.`,
    );
  }
  return (
    <div
      className="card"
      style={{
        marginTop: 14,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
        }}
        onClick={() => setOpen((o) => !o)}
      >
        <h4
          style={{
            margin: 0,
          }}
        >
          🔁 Recuperaciones
        </h4>
        <button
          className="btn-ghost"
          style={{
            padding: '4px 10px',
            fontSize: 12,
          }}
        >
          {open ? 'Cerrar' : 'Gestionar'}
        </button>
      </div>
      {open && (
        <div
          style={{
            marginTop: 12,
          }}
        >
          <div
            style={{
              marginBottom: 14,
            }}
          >
            <b
              style={{
                fontSize: 13,
              }}
            >
              Dar un crédito de recuperación extra
            </b>
            <div
              className="row"
              style={{
                marginTop: 6,
                alignItems: 'flex-end',
              }}
            >
              <div className="col">
                <Field label="Mes">
                  <select
                    value={creditMonth}
                    onChange={(e) => setCreditMonth(parseInt(e.target.value))}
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
                  <select
                    value={creditYear}
                    onChange={(e) => setCreditYear(parseInt(e.target.value))}
                  >
                    {[CY - 1, CY, CY + 1].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <button className="btn-secondary" disabled={savingCredit} onClick={grantCredit}>
                {savingCredit ? 'Guardando…' : '+1 crédito'}
              </button>
            </div>
          </div>
          <div>
            <b
              style={{
                fontSize: 13,
              }}
            >
              Reservar una recuperación en su nombre
            </b>
            <div
              className="row"
              style={{
                marginTop: 6,
                alignItems: 'flex-end',
              }}
            >
              <div className="col">
                <Field label="Clase">
                  <select value={bookGroupId} onChange={(e) => setBookGroupId(e.target.value)}>
                    <option value="">Elige…</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {DNF[g.day - 1]} {g.time_start} · {g.name} · {g.teacher}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="col">
                <Field label="Fecha">
                  <input
                    type="date"
                    value={bookDate}
                    onChange={(e) => setBookDate(e.target.value)}
                  />
                </Field>
              </div>
              <button className="btn-secondary" disabled={savingBooking} onClick={bookForStudent}>
                {savingBooking ? 'Guardando…' : 'Reservar'}
              </button>
            </div>
          </div>
          {msg && (
            <p
              style={{
                fontSize: 13,
                marginTop: 8,
              }}
            >
              {msg}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
