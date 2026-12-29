import { useEffect, useMemo, useState } from 'react';
import { sbAll, sbDeleteChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { isSchoolDay } from '../../../domain/course';
import { DNF, toLocalISO } from '../../../domain/dates';
import { capOf, classCategory, classColor } from '../../../domain/groups';
import {
  MAX_RECOVERY_WEEK_OFFSET,
  MIN_GROUP_FOR_RECOVERY,
  buildRecoveryCredits,
  creditsAvailableAt,
} from '../../../domain/recovery';

export function ManageStudentSessionsModal({ student, groups, onClose }) {
  const [busy, setBusy] = useState(false);
  const [extraGroupIds, setExtraGroupIds] = useState([]);
  const [cancellations, setCancellations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [allCancellations, setAllCancellations] = useState([]);
  const [famMembers, setFamMembers] = useState([]);
  const [famCancellations, setFamCancellations] = useState([]);
  const [cancelledSessions, setCancelledSessions] = useState([]);
  const [allBookings, setAllBookings] = useState([]);
  const [manualCredits, setManualCredits] = useState([]);
  const [msg, setMsg] = useState('');
  const [weekOffset, setWeekOffset] = useState(0);
  const [selected, setSelected] = useState('');
  function load() {
    sb.from('student_groups')
      .select('group_id')
      .eq('student_id', student.id)
      .then(({ data }) => setExtraGroupIds((data || []).map((r) => r.group_id)));
    sb.from('session_cancellations')
      .select('*')
      .eq('student_id', student.id)
      .then(({ data }) => setCancellations(data || []));
    sb.from('session_bookings')
      .select('*')
      .eq('student_id', student.id)
      .is('cancelled_at', null)
      .then(({ data }) => setBookings(data || []));
    sbAll('session_cancellations').then(({ data }) => setAllCancellations(data || []));
    sb.from('family_members')
      .select('*')
      .eq('parent_id', student.id)
      .then(({ data }) => setFamMembers(data || []));
    sbAll('family_session_cancellations').then(({ data }) => setFamCancellations(data || []));
    sb.from('cancelled_sessions')
      .select('*')
      .then(({ data }) => setCancelledSessions(data || []));
    sbAll('session_bookings', (q) => q.is('cancelled_at', null)).then(({ data }) =>
      setAllBookings(data || []),
    );
    sb.from('manual_recovery_credits')
      .select('*')
      .eq('student_id', student.id)
      .then(({ data }) => setManualCredits(data || []));
  }
  useEffect(load, []);
  const myGroupIds = [student.group_id, ...extraGroupIds].filter(Boolean);
  const myGroups = groups.filter((g) => myGroupIds.includes(g.id));
  const myCategories = new Set(myGroups.map((g) => classCategory(g.name)));
  function spotsFor(g, date) {
    const cancelsThatDay =
      allCancellations.filter((c) => c.group_id === g.id && c.session_date === date).length +
      famCancellations.filter((c) => c.group_id === g.id && c.session_date === date).length;
    const bookingsThatDay = allBookings.filter(
      (b) => b.group_id === g.id && b.session_date === date,
    ).length;
    return capOf(g) - (g.current_count || 0) + cancelsThatDay - bookingsThatDay;
  }
  const ownOccurrences = useMemo(() => {
    const list = [];
    const freshToday = toLocalISO(new Date());
    myGroups.forEach((g) => {
      for (let w = 0; w <= 1; w++) {
        const base = new Date(freshToday + 'T00:00:00');
        const dow = (base.getDay() + 6) % 7;
        const monday = new Date(base);
        monday.setDate(base.getDate() - dow + w * 7);
        const d = new Date(monday);
        d.setDate(monday.getDate() + (g.day - 1));
        const dateISO = toLocalISO(d);
        if (dateISO < freshToday) continue;
        if (!isSchoolDay(dateISO)) continue;
        if (g.start_date && dateISO < g.start_date) continue;
        if (
          (cancelledSessions || []).some((c) => c.group_id === g.id && c.session_date === dateISO)
        )
          continue;
        const alreadyCancelled = cancellations.some(
          (c) => c.group_id === g.id && c.session_date === dateISO,
        );
        list.push({
          group: g,
          date: dateISO,
          alreadyCancelled,
        });
      }
    });
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [myGroups, cancellations, cancelledSessions]);
  async function cancelOnBehalf(group, date) {
    if (
      !window.confirm(
        `¿Dar de baja a ${student.display_name} de "${group.name}" el ${date}? El hueco quedará libre para otra persona.`,
      )
    )
      return;
    if (busy) return;
    setBusy(true);
    setMsg('');
    const { error } = await sb.from('session_cancellations').insert({
      student_id: student.id,
      group_id: group.id,
      session_date: date,
    });
    setBusy(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setMsg('✅ Dado de baja para ese día.');
    load();
  }
  const famOccurrences = useMemo(() => {
    const list = [];
    const freshToday = toLocalISO(new Date());
    (famMembers || []).forEach((fm) => {
      const g = (groups || []).find((gg) => gg.id === fm.group_id);
      if (!g) return;
      for (let w = 0; w <= 1; w++) {
        const base = new Date(freshToday + 'T00:00:00');
        const dow = (base.getDay() + 6) % 7;
        const monday = new Date(base);
        monday.setDate(base.getDate() - dow + w * 7);
        const d = new Date(monday);
        d.setDate(monday.getDate() + (g.day - 1));
        const dateISO = toLocalISO(d);
        if (dateISO < freshToday) continue;
        if (!isSchoolDay(dateISO)) continue;
        if (g.start_date && dateISO < g.start_date) continue;
        if (
          (cancelledSessions || []).some((c) => c.group_id === g.id && c.session_date === dateISO)
        )
          continue;
        list.push({
          member: fm,
          group: g,
          date: dateISO,
          alreadyCancelled: famCancellations.some(
            (c) =>
              c.family_member_id === fm.id && c.group_id === g.id && c.session_date === dateISO,
          ),
        });
      }
    });
    return list.sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.member.display_name.localeCompare(b.member.display_name),
    );
  }, [famMembers, famCancellations, cancelledSessions, groups]);
  async function cancelFamilyOnBehalf(fm, group, date) {
    if (
      !window.confirm(
        `¿Dar de baja a ${fm.display_name} de "${group.name}" el ${date}? El hueco quedará libre para otra persona.`,
      )
    )
      return;
    if (busy) return;
    setBusy(true);
    setMsg('');
    const { error } = await sb.from('family_session_cancellations').insert({
      family_member_id: fm.id,
      group_id: group.id,
      session_date: date,
    });
    setBusy(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setMsg('✅ ' + fm.display_name + ' dado/a de baja para ese día.');
    load();
  }
  async function undoFamilyCancelOnBehalf(fm, group, date) {
    setMsg('');
    const { error } = await sbDeleteChecked(
      sb
        .from('family_session_cancellations')
        .delete()
        .eq('family_member_id', fm.id)
        .eq('group_id', group.id)
        .eq('session_date', date),
    );
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setMsg('✅ ' + fm.display_name + ' vuelve a estar apuntado/a ese día.');
    load();
  }
  async function undoCancelOnBehalf(group, date) {
    setMsg('');
    const { error } = await sbDeleteChecked(
      sb
        .from('session_cancellations')
        .delete()
        .eq('student_id', student.id)
        .eq('group_id', group.id)
        .eq('session_date', date),
    );
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setMsg('✅ Vuelve a estar apuntado/a ese día.');
    load();
  }
  const weekDates = useMemo(() => {
    const base = new Date();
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
  const sessionsByDate = useMemo(() => {
    const m = {};
    weekDates.forEach((date, i) => {
      const dow = i + 1;
      if (!isSchoolDay(date)) return;
      groups.forEach((g) => {
        if (g.active === false) return;
        if ((cancelledSessions || []).some((c) => c.group_id === g.id && c.session_date === date))
          return;
        if (myGroupIds.includes(g.id)) return;
        if ((g.current_count || 0) < MIN_GROUP_FOR_RECOVERY) return;
        if (g.day !== dow) return;
        if (g.start_date && date < g.start_date) return;
        if (!myCategories.has(classCategory(g.name))) return;
        if (spotsFor(g, date) <= 0) return;
        (m[date] = m[date] || []).push(g);
      });
      if (m[date]) m[date].sort((a, b) => a.time_start.localeCompare(b.time_start));
    });
    return m;
  }, [weekDates, groups, allCancellations, allBookings, myGroupIds]);
  const selectedInfo = useMemo(() => {
    if (!selected) return null;
    const [gid, date] = selected.split('::');
    const g = groups.find((gg) => String(gg.id) === gid);
    return g
      ? {
          group: g,
          date,
        }
      : null;
  }, [selected, groups]);
  const creditsForSelectedDate = selectedInfo
    ? creditsAvailableAt(
        buildRecoveryCredits(cancellations, manualCredits),
        bookings
          .filter(
            (b) =>
              b.booking_type === 'recovery' &&
              !(cancelledSessions || []).some(
                (c) => c.group_id === b.group_id && c.session_date === b.session_date,
              ),
          )
          .map((b) => b.session_date),
        selectedInfo.date,
      )
    : 0;
  async function bookOnBehalf() {
    setMsg('');
    if (!selectedInfo) {
      setMsg('Elige una sesión del calendario.');
      return;
    }
    if (busy) return;
    setBusy(true);
    const { error } = await sb.from('session_bookings').insert({
      student_id: student.id,
      group_id: selectedInfo.group.id,
      session_date: selectedInfo.date,
      booking_type: 'recovery',
    });
    setBusy(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setMsg(`✅ Reservada la recuperación en "${selectedInfo.group.name}" el ${selectedInfo.date}.`);
    setSelected('');
    load();
  }
  const firstDate = new Date(weekDates[0] + 'T00:00:00');
  const lastDate = new Date(weekDates[4] + 'T00:00:00');
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3
          style={{
            marginTop: 0,
          }}
        >
          Gestionar clases de {student.display_name}
        </h3>
        <h4
          style={{
            marginBottom: 6,
          }}
        >
          Sus próximas clases fijas
        </h4>
        {ownOccurrences.length === 0 && (
          <div
            style={{
              fontSize: 13,
              color: 'var(--gris)',
            }}
          >
            No tiene clases fijas próximas.
          </div>
        )}
        {ownOccurrences.map((o, i) => (
          <div
            key={i}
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
              {o.group.name} · {o.date}
              {o.alreadyCancelled && (
                <span
                  style={{
                    color: 'var(--rojo)',
                  }}
                >
                  {' '}
                  (de baja)
                </span>
              )}
            </span>
            {o.alreadyCancelled ? (
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                }}
                onClick={() => undoCancelOnBehalf(o.group, o.date)}
              >
                Deshacer baja
              </button>
            ) : (
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                  color: 'var(--rojo)',
                }}
                disabled={busy}
                onClick={() => cancelOnBehalf(o.group, o.date)}
              >
                Dar de baja
              </button>
            )}
          </div>
        ))}
        {famOccurrences.length > 0 && (
          <h4
            style={{
              marginTop: 16,
              marginBottom: 6,
            }}
          >
            Sus familiares (clases fijas)
          </h4>
        )}
        {famOccurrences.map((o, i) => (
          <div
            key={'fam' + i}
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
              <b>{o.member.display_name}</b> · {o.group.name} · {o.date}
              {o.alreadyCancelled && (
                <span
                  style={{
                    color: 'var(--rojo)',
                  }}
                >
                  {' '}
                  (de baja)
                </span>
              )}
            </span>
            {o.alreadyCancelled ? (
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                }}
                onClick={() => undoFamilyCancelOnBehalf(o.member, o.group, o.date)}
              >
                Deshacer baja
              </button>
            ) : (
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                  color: 'var(--rojo)',
                }}
                disabled={busy}
                onClick={() => cancelFamilyOnBehalf(o.member, o.group, o.date)}
              >
                Dar de baja
              </button>
            )}
          </div>
        ))}
        <h4
          style={{
            marginTop: 16,
            marginBottom: 6,
          }}
        >
          Reservar una recuperación para él/ella
        </h4>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
          }}
        >
          <button
            className="btn-ghost"
            style={{
              padding: '6px 12px',
            }}
            onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
            disabled={weekOffset === 0}
          >
            ← Semana anterior
          </button>
          <div
            style={{
              fontWeight: 700,
              color: 'var(--azul-oscuro)',
              fontSize: 13,
            }}
          >
            {firstDate.getDate()}/{firstDate.getMonth() + 1} – {lastDate.getDate()}/
            {lastDate.getMonth() + 1}
          </div>
          <button
            className="btn-ghost"
            style={{
              padding: '6px 12px',
            }}
            onClick={() => setWeekOffset((w) => Math.min(MAX_RECOVERY_WEEK_OFFSET, w + 1))}
            disabled={weekOffset >= MAX_RECOVERY_WEEK_OFFSET}
          >
            Semana siguiente →
          </button>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5,1fr)',
            gap: 6,
          }}
        >
          {weekDates.map((date, i) => {
            const closed = !isSchoolDay(date);
            const sessionsThatDay = sessionsByDate[date] || [];
            return (
              <div key={date}>
                <div
                  style={{
                    textAlign: 'center',
                    fontWeight: 700,
                    fontSize: 11,
                    color: 'var(--azul-oscuro)',
                    marginBottom: 4,
                  }}
                >
                  {DNF[i]}
                  <br />
                  {new Date(date + 'T00:00:00').getDate()}
                </div>
                {closed && (
                  <div
                    style={{
                      fontSize: 10,
                      color: 'var(--gris)',
                      textAlign: 'center',
                    }}
                  >
                    Sin clase
                  </div>
                )}
                {!closed && sessionsThatDay.length === 0 && (
                  <div
                    style={{
                      fontSize: 10,
                      color: 'var(--gris)',
                      textAlign: 'center',
                    }}
                  >
                    —
                  </div>
                )}
                {sessionsThatDay.map((g) => {
                  const key = g.id + '::' + date;
                  const sel = selected === key;
                  return (
                    <div
                      key={key}
                      onClick={() => setSelected(key)}
                      style={{
                        cursor: 'pointer',
                        marginBottom: 4,
                        borderRadius: 8,
                        padding: '4px 5px',
                        background: sel ? '#FFF3D6' : '#fff',
                        border: `2px solid ${sel ? 'var(--mostaza)' : classColor(g.name)}`,
                        fontSize: 10,
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 700,
                        }}
                      >
                        {g.name}
                      </div>
                      <div
                        style={{
                          color: classColor(g.name),
                        }}
                      >
                        {g.time_start}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <button
          className="btn-secondary"
          style={{
            marginTop: 10,
            width: '100%',
          }}
          disabled={!selectedInfo || creditsForSelectedDate <= 0 || busy}
          onClick={bookOnBehalf}
        >
          {busy ? 'Reservando…' : 'Reservar recuperación'}
        </button>
        {selectedInfo && creditsForSelectedDate <= 0 && (
          <p
            style={{
              fontSize: 12,
              color: 'var(--rojo)',
            }}
          >
            No tiene crédito de recuperación válido para esa fecha (cada falta da 30 días para
            recuperar) — puedes concedérselo manualmente desde su perfil si corresponde.
          </p>
        )}
        {msg && (
          <div
            style={{
              marginTop: 10,
              padding: '10px 12px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 600,
              background: msg.startsWith('❌') ? '#FCE7E7' : '#E4F7EC',
              color: msg.startsWith('❌') ? 'var(--rojo)' : 'var(--verde)',
            }}
          >
            {msg}
          </div>
        )}
        <button
          className="btn-ghost"
          style={{
            width: '100%',
            marginTop: 12,
          }}
          onClick={onClose}
        >
          Cerrar
        </button>
      </div>
    </div>
  );
}
