import { useEffect, useMemo, useState } from 'react';
import { loadOccupancy } from '../../core/data/occupancy';
import { sbDeleteChecked } from '../../core/data/queries';
import { sb } from '../../core/supabase';
import { nextOccurrences } from '../../domain/course';
import { hoursUntil, sessionDateTime } from '../../domain/dates';
import { capOf, occCounts } from '../../domain/groups';

export function MySessionsPanel({ profile, groups, allGroups }) {
  const [busy, setBusy] = useState(false);
  const [cancellations, setCancellations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [occupancy, setOccupancy] = useState([]);
  const [msg, setMsg] = useState('');
  const [famMembers, setFamMembers] = useState([]);
  const [famCancellations, setFamCancellations] = useState([]);
  const famOccurrences = useMemo(() => {
    const list = [];
    (famMembers || []).forEach((fm) => {
      const g = (allGroups || []).find((gg) => gg.id === fm.group_id);
      if (!g) return;
      nextOccurrences(g.day, 4, g.start_date).forEach((date) =>
        list.push({
          member: fm,
          group: g,
          date,
          cancelled: famCancellations.some(
            (c) => c.family_member_id === fm.id && c.group_id === g.id && c.session_date === date,
          ),
        }),
      );
    });
    return list.sort(
      (a, b) =>
        (sessionDateTime(a.date, a.group.time_start) as any) -
          (sessionDateTime(b.date, b.group.time_start) as any) ||
        a.member.display_name.localeCompare(b.member.display_name),
    );
  }, [famMembers, famCancellations, allGroups]);
  const occurrences = useMemo(() => {
    const list = [];
    (groups || []).forEach((g) =>
      nextOccurrences(g.day, 4, g.start_date).forEach((date) =>
        list.push({
          group: g,
          date,
          type: 'regular',
        }),
      ),
    );
    (bookings || []).forEach((b) => {
      const g = (allGroups || []).find((gg) => gg.id === b.group_id);
      if (g)
        list.push({
          group: g,
          date: b.session_date,
          type: b.booking_type,
        });
    });
    return list.sort(
      (a, b) =>
        (sessionDateTime(a.date, a.group.time_start) as any) -
        (sessionDateTime(b.date, b.group.time_start) as any),
    );
  }, [groups, bookings, allGroups]);
  function load() {
    sb.from('session_cancellations')
      .select('*')
      .eq('student_id', profile.id)
      .then(({ data }) => setCancellations(data || []));
    sb.from('session_bookings')
      .select('*')
      .eq('student_id', profile.id)
      .is('cancelled_at', null)
      .then(({ data }) => setBookings(data || []));
    sb.from('family_members')
      .select('*')
      .eq('parent_id', profile.id)
      .then(({ data }) => setFamMembers(data || []));
    sb.from('family_session_cancellations')
      .select('*')
      .then(({ data }) => setFamCancellations(data || []));
    loadOccupancy().then(setOccupancy);
  }
  useEffect(load, [(groups || []).map((g) => g.id).join(',')]);
  async function cancelFamilySession(fm, group, date) {
    if (
      !window.confirm(
        `¿Seguro que quieres dar de baja a ${fm.display_name} de "${group.name}" el ${date}?`,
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
    if (error) setMsg(error.message);
    else {
      setMsg(fm.display_name + ' no vendrá a esa clase. El hueco queda libre para otra persona.');
      load();
    }
  }
  async function undoFamilyCancel(fm, group, date) {
    if (!window.confirm(`¿Volver a apuntar a ${fm.display_name} a "${group.name}" el ${date}?`))
      return;
    setMsg('');
    const { error } = await sbDeleteChecked(
      sb
        .from('family_session_cancellations')
        .delete()
        .eq('family_member_id', fm.id)
        .eq('group_id', group.id)
        .eq('session_date', date),
    );
    if (error) setMsg(error.message);
    else {
      setMsg(fm.display_name + ' vuelve a estar apuntado/a a esa clase.');
      load();
    }
  }
  async function cancelSession(group, date) {
    if (!window.confirm(`¿Seguro que quieres darte de baja de "${group.name}" el ${date}?`)) return;
    if (busy) return;
    setBusy(true);
    setMsg('');
    const d = new Date(date + 'T00:00:00');
    const y = d.getFullYear(),
      m = d.getMonth() + 1;
    const cancelsThisMonthAlready = cancellations.filter((c) => {
      const dd = new Date(c.session_date + 'T00:00:00');
      return dd.getFullYear() === y && dd.getMonth() + 1 === m;
    }).length;
    const { error } = await sb.from('session_cancellations').insert({
      student_id: profile.id,
      group_id: group.id,
      session_date: date,
    });
    setBusy(false);
    if (error) setMsg(error.message);
    else {
      setMsg(
        cancelsThisMonthAlready === 0
          ? 'Te has dado de baja de esa clase. Ya tienes derecho a recuperarla.'
          : 'Te has dado de baja de esa clase, y el hueco queda libre para otra persona. Este mes ya has usado tu recuperación, así que esta baja no genera una nueva.',
      );
      load();
    }
  }
  function canUndo(group, date) {
    const cap = capOf(group);
    const { cancels: cancelsThatDate, bookings: bookingsThatDate } = occCounts(
      occupancy,
      group.id,
      date,
    );
    const availableIfRejoins =
      cap - (group.current_count || 0) - bookingsThatDate + (cancelsThatDate - 1);
    return availableIfRejoins >= 0;
  }
  async function undoCancel(group, date) {
    if (!window.confirm(`¿Volver a apuntarte a "${group.name}" el ${date}?`)) return;
    setMsg('');
    const { error } = await sbDeleteChecked(
      sb
        .from('session_cancellations')
        .delete()
        .eq('student_id', profile.id)
        .eq('group_id', group.id)
        .eq('session_date', date),
    );
    if (error) setMsg(error.message);
    else {
      setMsg('¡Vuelves a estar apuntada a esa clase!');
      load();
    }
  }
  if ((!groups || groups.length === 0) && famOccurrences.length === 0) return null;
  return (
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
        Mis próximas clases
      </h3>
      {occurrences.map(({ group, date, type }) => {
        const cancelled =
          type === 'regular' &&
          cancellations.some((c) => c.session_date === date && c.group_id === group.id);
        const hrs = hoursUntil(date, group.time_start);
        const canCancel = type === 'regular' && !cancelled && hrs >= 5;
        const canReactivate = cancelled && hrs >= 24 && canUndo(group, date);
        return (
          <div
            key={group.id + '::' + date + '::' + type}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '8px 0',
              borderBottom: '1px solid #EEF2F8',
            }}
          >
            <span>
              {group.name} · {date} · {group.time_start}-{group.time_end}
              {cancelled && (
                <span
                  className="badge badge-warn"
                  style={{
                    marginLeft: 8,
                  }}
                >
                  Baja registrada
                </span>
              )}
              {type === 'recovery' && (
                <span
                  className="badge badge-ok"
                  style={{
                    marginLeft: 8,
                  }}
                >
                  Clase de recuperación
                </span>
              )}
              {type === 'voucher' && (
                <span
                  className="badge badge-ok"
                  style={{
                    marginLeft: 8,
                  }}
                >
                  Bono canjeado
                </span>
              )}
            </span>
            {type === 'regular' && !cancelled && (
              <button
                className="btn-ghost"
                disabled={!canCancel || busy}
                onClick={() => cancelSession(group, date)}
                title={!canCancel ? 'Ya quedan menos de 5 horas' : ''}
              >
                Darme de baja
              </button>
            )}
            {cancelled && (
              <button
                className="btn-ghost"
                disabled={!canReactivate}
                onClick={() => undoCancel(group, date)}
                title={
                  hrs < 24
                    ? 'Ya queda menos de 1 día para la clase'
                    : !canUndo(group, date)
                      ? 'Alguien ha ocupado ese hueco con una recuperación'
                      : ''
                }
              >
                Volver a registrar mi asistencia
              </button>
            )}
          </div>
        );
      })}
      {famOccurrences.length > 0 && (
        <h4
          style={{
            marginTop: 14,
            marginBottom: 4,
          }}
        >
          Clases de mi familia
        </h4>
      )}
      {famOccurrences.map(({ member, group, date, cancelled }) => {
        const hrs = hoursUntil(date, group.time_start);
        const canCancel = !cancelled && hrs >= 5;
        const canReactivate = cancelled && hrs >= 24 && canUndo(group, date);
        return (
          <div
            key={'fam::' + member.id + '::' + group.id + '::' + date}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '8px 0',
              borderBottom: '1px solid #EEF2F8',
            }}
          >
            <span>
              <b>{member.display_name}</b> · {group.name} · {date} · {group.time_start}-
              {group.time_end}
              {cancelled && (
                <span
                  className="badge badge-warn"
                  style={{
                    marginLeft: 8,
                  }}
                >
                  Baja registrada
                </span>
              )}
            </span>
            {!cancelled && (
              <button
                className="btn-ghost"
                disabled={!canCancel || busy}
                onClick={() => cancelFamilySession(member, group, date)}
                title={!canCancel ? 'Ya quedan menos de 5 horas' : ''}
              >
                Dar de baja
              </button>
            )}
            {cancelled && (
              <button
                className="btn-ghost"
                disabled={!canReactivate}
                onClick={() => undoFamilyCancel(member, group, date)}
                title={
                  hrs < 24
                    ? 'Ya queda menos de 1 día para la clase'
                    : !canUndo(group, date)
                      ? 'Alguien ha ocupado ese hueco con una recuperación'
                      : ''
                }
              >
                Volver a apuntar
              </button>
            )}
          </div>
        );
      })}
      {msg && <p className="ok">{msg}</p>}
    </div>
  );
}
