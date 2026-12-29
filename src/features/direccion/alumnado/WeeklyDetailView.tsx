import { useEffect, useMemo, useState } from 'react';
import { sbDeleteChecked, sbUpdateChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { closureLabelFor, isSchoolDay } from '../../../domain/course';
import { DNF, toLocalISO } from '../../../domain/dates';
import { capOf, classColor, dayAttendees } from '../../../domain/groups';

export function WeeklyDetailView({ groups, profiles, extraEnrollments, familyMembers }) {
  const [weekOffset, setWeekOffset] = useState(0);
  useEffect(() => {
    setWeekOffset(0);
  }, []);
  const [allBookings, setAllBookings] = useState([]);
  const [allCancellations, setAllCancellations] = useState([]);
  const [allFamilyCancellations, setAllFamilyCancellations] = useState([]);
  const [cancelledSessions, setCancelledSessions] = useState([]);
  const [expanded, setExpanded] = useState(null);
  const [cancellingKey, setCancellingKey] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [addingKey, setAddingKey] = useState(null);
  const [addQuery, setAddQuery] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editMsg, setEditMsg] = useState('');
  const [savingCancel, setSavingCancel] = useState(false);
  const weekDates = useMemo(() => {
    const base = new Date(); // fecha real en este instante, no la del momento en que se cargó la página
    base.setHours(0, 0, 0, 0);
    const dow = (base.getDay() + 6) % 7;
    const monday = new Date(base);
    monday.setDate(base.getDate() - dow + weekOffset * 7);
    return Array.from(
      {
        length: 5,
      },
      (_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        return toLocalISO(d);
      },
    );
  }, [weekOffset]);
  function load() {
    sb.from('session_bookings')
      .select('*')
      .gte('session_date', weekDates[0])
      .lte('session_date', weekDates[4])
      .is('cancelled_at', null)
      .then(({ data }) => setAllBookings(data || []));
    sb.from('session_cancellations')
      .select('*')
      .gte('session_date', weekDates[0])
      .lte('session_date', weekDates[4])
      .then(({ data }) => setAllCancellations(data || []));
    sb.from('family_session_cancellations')
      .select('*')
      .gte('session_date', weekDates[0])
      .lte('session_date', weekDates[4])
      .then(({ data }) => setAllFamilyCancellations(data || []));
    sb.from('cancelled_sessions')
      .select('*')
      .gte('session_date', weekDates[0])
      .lte('session_date', weekDates[4])
      .then(({ data }) => setCancelledSessions(data || []));
  }
  useEffect(load, [weekDates]);
  function isCancelled(groupId, date) {
    return cancelledSessions.find((c) => c.group_id === groupId && c.session_date === date);
  }
  async function cancelSession(groupId, date) {
    if (savingCancel) return;
    setSavingCancel(true);
    const { error } = await sb.from('cancelled_sessions').insert({
      group_id: groupId,
      session_date: date,
      reason: cancelReason.trim() || null,
      cancelled_by: 'dirección',
    });
    setSavingCancel(false);
    if (error) {
      alert('No se ha podido cancelar la clase: ' + error.message);
      return;
    }
    setCancellingKey(null);
    setCancelReason('');
    load();
  }
  // ---- Cambios puntuales sobre quién viene a una clase concreta un día concreto ----
  function resolveAttendee(a, g, date) {
    if (a.type !== 'fija') {
      const b = allBookings.find(
        (bb) =>
          bb.group_id === g.id &&
          bb.session_date === date &&
          profiles.find((pp) => pp.id === bb.student_id)?.display_name === a.name,
      );
      return b ? { kind: 'booking', booking: b } : null;
    }
    const fm = (familyMembers || []).find((f) => f.group_id === g.id && f.display_name === a.name);
    if (fm) return { kind: 'family', fm };
    const pr = profiles.find((pp) => pp.display_name === a.name);
    return pr ? { kind: 'student', pr } : null;
  }
  async function runEdit(fn, okMsg) {
    if (editBusy) return;
    setEditBusy(true);
    setEditMsg('');
    const res = await fn();
    setEditBusy(false);
    if (res && res.error) {
      setEditMsg('❌ ' + res.error.message);
      return;
    }
    setEditMsg(okMsg);
    load();
  }
  function removeAttendee(a, g, date) {
    const r = resolveAttendee(a, g, date);
    if (!r) {
      setEditMsg('❌ No encuentro a ' + a.name + ' para quitarla/o de este día.');
      return;
    }
    const txt =
      r.kind === 'booking'
        ? `¿Quitar la reserva de ${a.name} (${a.type}) del ${date}?`
        : `¿Quitar a ${a.name} solo el ${date}? Seguirá inscrita/o en la clase el resto de días.`;
    if (!window.confirm(txt)) return;
    if (r.kind === 'student')
      runEdit(
        () =>
          sb
            .from('session_cancellations')
            .insert({ student_id: r.pr.id, group_id: g.id, session_date: date }),
        '✅ ' + a.name + ' quitada/o de este día.',
      );
    else if (r.kind === 'family')
      runEdit(
        () =>
          sb
            .from('family_session_cancellations')
            .insert({ family_member_id: r.fm.id, group_id: g.id, session_date: date }),
        '✅ ' + a.name + ' quitada/o de este día.',
      );
    else
      runEdit(
        async () =>
          (await sbUpdateChecked(
            sb
              .from('session_bookings')
              .update({ cancelled_at: new Date().toISOString() })
              .eq('id', r.booking.id),
            'quitar la reserva',
          ))
            ? {}
            : { error: { message: 'no se ha podido quitar la reserva' } },
        '✅ Reserva de ' + a.name + ' quitada.',
      );
  }
  function restoreAttendee(rm, g, date) {
    if (!window.confirm(`¿Volver a apuntar a ${rm.name} el ${date}?`)) return;
    if (rm.kind === 'family')
      runEdit(
        () => sbDeleteChecked(sb.from('family_session_cancellations').delete().eq('id', rm.id)),
        '✅ ' + rm.name + ' vuelve a estar apuntada/o.',
      );
    else
      runEdit(
        () => sbDeleteChecked(sb.from('session_cancellations').delete().eq('id', rm.id)),
        '✅ ' + rm.name + ' vuelve a estar apuntada/o.',
      );
  }
  function addAttendee(pr, g, date, count, cap) {
    if (
      count >= cap &&
      !window.confirm(
        `La clase ya está completa (${count}/${cap}). ¿Añadir a ${pr.display_name} igualmente?`,
      )
    )
      return;
    runEdit(
      () =>
        sb.from('session_bookings').insert({
          student_id: pr.id,
          group_id: g.id,
          session_date: date,
          booking_type: 'recovery',
        }),
      '✅ ' + pr.display_name + ' añadida/o a la clase del ' + date + ' (como recuperación).',
    );
    setAddQuery('');
  }
  async function uncancelSession(id) {
    if (!window.confirm('¿Reactivar esta clase para ese día?')) return;
    const { error } = await sbDeleteChecked(sb.from('cancelled_sessions').delete().eq('id', id));
    if (error) {
      alert('No se ha podido reactivar: ' + error.message);
      return;
    }
    load();
  }
  const firstDate = new Date(weekDates[0] + 'T00:00:00');
  const lastDate = new Date(weekDates[4] + 'T00:00:00');
  return (
    <div>
      <div
        className="row"
        style={{
          marginBottom: 14,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <button className="btn-ghost" onClick={() => setWeekOffset((w) => w - 1)}>
          ← Semana anterior
        </button>
        <div
          style={{
            fontWeight: 800,
            color: 'var(--azul-oscuro)',
          }}
        >
          {firstDate.getDate()}/{firstDate.getMonth() + 1} – {lastDate.getDate()}/
          {lastDate.getMonth() + 1}
        </div>
        <button className="btn-ghost" onClick={() => setWeekOffset((w) => w + 1)}>
          Semana siguiente →
        </button>
      </div>
      {weekOffset !== 0 && (
        <div
          style={{
            textAlign: 'center',
            marginBottom: 10,
          }}
        >
          <button
            className="btn-ghost"
            style={{
              fontSize: 12,
            }}
            onClick={() => setWeekOffset(0)}
          >
            Volver a esta semana
          </button>
        </div>
      )}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))',
          gap: 10,
        }}
      >
        {weekDates.map((date, i) => {
          const d = new Date(date + 'T00:00:00');
          const dow = i + 1;
          const closed = !isSchoolDay(date);
          // En festivos / vacaciones no hay clases: no se listan (ni se pueden cancelar, ni cuentan para nada)
          const classesToday = closed
            ? []
            : groups
                .filter(
                  (g) =>
                    g.active !== false && g.day === dow && (!g.start_date || date >= g.start_date),
                )
                .sort((a, b) => a.time_start.localeCompare(b.time_start));
          return (
            <div key={date}>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: 13,
                  color: 'var(--azul-oscuro)',
                  marginBottom: 6,
                  borderBottom: '2px solid var(--azul-claro)',
                  paddingBottom: 4,
                }}
              >
                {DNF[i]} {d.getDate()}/{d.getMonth() + 1}
              </div>
              {closed && (
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--gris)',
                  }}
                >
                  🚫 Sin clase{closureLabelFor(date) ? ' — ' + closureLabelFor(date) : ''}
                </div>
              )}
              {!closed && classesToday.length === 0 && (
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--gris)',
                  }}
                >
                  —
                </div>
              )}
              {classesToday.map((g) => {
                const cancelled = isCancelled(g.id, date);
                const attendees = dayAttendees(g, date, {
                  profiles,
                  extraEnrollments,
                  familyMembers,
                  allBookings,
                  allCancellations,
                  allFamilyCancellations,
                });
                const cap = capOf(g);
                const key = g.id + '::' + date;
                const isOpen = expanded === key;
                const low = attendees.length <= 2;
                if (cancelled) {
                  return (
                    <div
                      key={key}
                      style={{
                        marginBottom: 6,
                        borderRadius: 10,
                        padding: '8px 10px',
                        background: '#F3F3F3',
                        border: '2px dashed #ccc',
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 12,
                          color: 'var(--gris)',
                        }}
                      >
                        🚫 {g.name} — cancelada este día
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--gris)',
                        }}
                      >
                        {g.teacher} · {g.time_start}
                        {cancelled.reason && ` · ${cancelled.reason}`}
                      </div>
                      <button
                        className="btn-ghost"
                        style={{
                          padding: '2px 8px',
                          fontSize: 10,
                          marginTop: 4,
                        }}
                        onClick={() => uncancelSession(cancelled.id)}
                      >
                        Reactivar
                      </button>
                    </div>
                  );
                }
                return (
                  <div key={key}>
                    <div
                      onClick={() => setExpanded(isOpen ? null : key)}
                      style={{
                        cursor: 'pointer',
                        marginBottom: 6,
                        borderRadius: 10,
                        padding: '8px 10px',
                        background: isOpen ? '#FFF3D6' : '#fff',
                        border: `2px solid ${isOpen ? 'var(--mostaza)' : classColor(g.name)}`,
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 12,
                        }}
                      >
                        {g.name}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: classColor(g.name),
                        }}
                      >
                        {g.teacher} · {g.time_start}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: low ? 'var(--rojo)' : 'var(--gris)',
                          fontWeight: low ? 700 : 400,
                        }}
                      >
                        {attendees.length}/{cap} asistentes{low ? ' ⚠️' : ''}
                      </div>
                    </div>
                    {isOpen && (
                      <div
                        style={{
                          background: 'var(--fondo)',
                          borderRadius: 10,
                          padding: 10,
                          marginBottom: 10,
                          marginTop: -4,
                        }}
                      >
                        {attendees.length === 0 && (
                          <div
                            style={{
                              fontSize: 12,
                              color: 'var(--gris)',
                            }}
                          >
                            Nadie previsto todavía.
                          </div>
                        )}
                        {attendees.map((a, idx) => (
                          <div
                            key={idx}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              padding: '3px 0',
                              fontSize: 12,
                              borderBottom: '1px solid #E2E8F0',
                            }}
                          >
                            <span>{a.name}</span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              {a.type !== 'fija' && (
                                <span
                                  className="badge"
                                  style={{
                                    background:
                                      a.type === 'flexible'
                                        ? '#E4F7EC'
                                        : a.type === 'bono'
                                          ? '#FFF3D6'
                                          : '#E8F0FA',
                                    color:
                                      a.type === 'flexible'
                                        ? 'var(--verde)'
                                        : a.type === 'bono'
                                          ? '#6a4b00'
                                          : 'var(--azul-oscuro)',
                                    fontSize: 9,
                                  }}
                                >
                                  {a.type}
                                </span>
                              )}
                              <button
                                className="btn-ghost"
                                style={{ padding: '1px 6px', fontSize: 10, color: 'var(--rojo)' }}
                                disabled={editBusy}
                                onClick={() => removeAttendee(a, g, date)}
                                title="Quitar solo este día"
                              >
                                ✕ Quitar
                              </button>
                            </span>
                          </div>
                        ))}
                        {(() => {
                          const removed = [
                            ...allCancellations
                              .filter((c) => c.group_id === g.id && c.session_date === date)
                              .map((c) => ({
                                id: c.id,
                                kind: 'student',
                                name: profiles.find((pp) => pp.id === c.student_id)?.display_name,
                              })),
                            ...allFamilyCancellations
                              .filter((c) => c.group_id === g.id && c.session_date === date)
                              .map((c) => ({
                                id: c.id,
                                kind: 'family',
                                name: (familyMembers || []).find((f) => f.id === c.family_member_id)
                                  ?.display_name,
                              })),
                          ].filter((r) => r.name);
                          const names = new Set(attendees.map((a) => a.name));
                          const q = addQuery.trim().toLowerCase();
                          const candidates =
                            addingKey === key && q.length >= 2
                              ? profiles
                                  .filter(
                                    (pp) =>
                                      pp.role === 'student' &&
                                      !names.has(pp.display_name) &&
                                      pp.display_name.toLowerCase().includes(q),
                                  )
                                  .slice(0, 6)
                              : [];
                          return (
                            <div>
                              {removed.length > 0 && (
                                <div style={{ marginTop: 8, fontSize: 11, color: 'var(--gris)' }}>
                                  <div style={{ fontWeight: 700 }}>Quitadas/os este día:</div>
                                  {removed.map((rm, ri) => (
                                    <div
                                      key={ri}
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        padding: '2px 0',
                                      }}
                                    >
                                      <span>{rm.name}</span>
                                      <button
                                        className="btn-ghost"
                                        style={{ padding: '1px 6px', fontSize: 10 }}
                                        disabled={editBusy}
                                        onClick={() => restoreAttendee(rm, g, date)}
                                      >
                                        ↩ Volver a apuntar
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {addingKey !== key ? (
                                <button
                                  className="btn-ghost"
                                  style={{ marginTop: 8, fontSize: 11 }}
                                  onClick={() => {
                                    setAddingKey(key);
                                    setAddQuery('');
                                  }}
                                >
                                  ＋ Añadir alumna/o este día
                                </button>
                              ) : (
                                <div style={{ marginTop: 8 }}>
                                  <input
                                    style={{ fontSize: 12, width: '100%' }}
                                    autoFocus
                                    value={addQuery}
                                    onChange={(e) => setAddQuery(e.target.value)}
                                    placeholder="Busca por nombre (mín. 2 letras)"
                                  />
                                  {candidates.map((pr) => (
                                    <div
                                      key={pr.id}
                                      style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        padding: '3px 0',
                                        fontSize: 12,
                                        borderBottom: '1px solid #E2E8F0',
                                      }}
                                    >
                                      <span>{pr.display_name}</span>
                                      <button
                                        className="btn-secondary"
                                        style={{ padding: '2px 8px', fontSize: 11 }}
                                        disabled={editBusy}
                                        onClick={() =>
                                          addAttendee(pr, g, date, attendees.length, cap)
                                        }
                                      >
                                        Añadir
                                      </button>
                                    </div>
                                  ))}
                                  {q.length >= 2 && candidates.length === 0 && (
                                    <div
                                      style={{ fontSize: 11, color: 'var(--gris)', marginTop: 4 }}
                                    >
                                      Nadie con ese nombre (o ya viene).
                                    </div>
                                  )}
                                  <button
                                    className="btn-ghost"
                                    style={{ marginTop: 4, fontSize: 11 }}
                                    onClick={() => {
                                      setAddingKey(null);
                                      setAddQuery('');
                                    }}
                                  >
                                    Cerrar
                                  </button>
                                </div>
                              )}
                              {editMsg && (
                                <div style={{ fontSize: 12, marginTop: 6 }}>{editMsg}</div>
                              )}
                            </div>
                          );
                        })()}
                        {cancellingKey !== key ? (
                          <button
                            className="btn-ghost"
                            style={{
                              marginTop: 8,
                              fontSize: 11,
                              color: 'var(--rojo)',
                            }}
                            onClick={() => setCancellingKey(key)}
                          >
                            Cancelar esta clase solo este día
                          </button>
                        ) : (
                          <div
                            style={{
                              marginTop: 8,
                            }}
                          >
                            {attendees.filter((a) => a.type !== 'fija').length > 0 && (
                              <div
                                style={{
                                  background: '#FFF3D6',
                                  border: '1px solid var(--mostaza)',
                                  borderRadius: 8,
                                  padding: '6px 8px',
                                  fontSize: 12,
                                  marginBottom: 6,
                                }}
                              >
                                ⚠️ Tienen reserva en esta clase (avísales; si es recuperación, no
                                gastan crédito):{' '}
                                {attendees
                                  .filter((a) => a.type !== 'fija')
                                  .map((a) => a.name + ' (' + a.type + ')')
                                  .join(', ')}
                              </div>
                            )}
                            <input
                              style={{
                                fontSize: 12,
                                width: '100%',
                                marginBottom: 6,
                              }}
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="Motivo (opcional): ej. pocos alumnos"
                            />
                            <div
                              className="row"
                              style={{
                                gap: 6,
                              }}
                            >
                              <button
                                className="btn-ghost"
                                style={{
                                  fontSize: 11,
                                }}
                                onClick={() => {
                                  setCancellingKey(null);
                                  setCancelReason('');
                                }}
                              >
                                Cancelar
                              </button>
                              <button
                                className="btn-primary"
                                style={{
                                  fontSize: 11,
                                  padding: '4px 10px',
                                }}
                                disabled={savingCancel}
                                onClick={() => cancelSession(g.id, date)}
                              >
                                {savingCancel ? 'Cancelando…' : 'Confirmar'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
