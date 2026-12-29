import { useEffect, useMemo, useState } from 'react';
import { loadOccupancy } from '../../core/data/occupancy';
import { sb } from '../../core/supabase';
import { isSchoolDay } from '../../domain/course';
import { DNF, MN, hoursUntil, toLocalISO, todayISO } from '../../domain/dates';
import { FLEX_MONTHLY_SESSIONS, withdrawalIsCurrent } from '../../domain/fees';
import { capOf, classColor, occCounts } from '../../domain/groups';
import { COURSE_START } from '../../domain/settings';
import { Field } from '../../shared/Field';
import { SpotsBar } from '../../shared/SpotsBar';

export function FlexBookingPanel({ profile, groups }) {
  const [busy, setBusy] = useState(false);
  const [bookings, setBookings] = useState([]);
  const [occupancy, setOccupancy] = useState([]);
  const [cancelledSessions, setCancelledSessions] = useState([]);
  const [passes, setPasses] = useState([]);
  const [myWithdrawals, setMyWithdrawals] = useState([]);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selected, setSelected] = useState('');
  const [useType, setUseType] = useState('flex');
  const [msg, setMsg] = useState('');
  const [cancellingId, setCancellingId] = useState(null);
  function load() {
    sb.from('session_bookings')
      .select('*')
      .eq('student_id', profile.id)
      .is('cancelled_at', null)
      .then(({ data }) => setBookings(data || []));
    loadOccupancy().then(setOccupancy);
    sb.from('cancelled_sessions')
      .select('*')
      .then(({ data }) => setCancelledSessions(data || []));
    sb.from('flex_passes')
      .select('*')
      .eq('student_id', profile.id)
      .order('created_at')
      .then(({ data }) => setPasses(data || []));
    sb.from('withdrawal_requests')
      .select('*')
      .eq('student_id', profile.id)
      .in('status', ['pending', 'processed'])
      .then(({ data }) => setMyWithdrawals(data || []));
  }
  useEffect(load, []);
  const isFlex = profile.enrollment_mode === 'flex';
  // Baja pedida: la cuota flexible sigue hasta el último día del mes en curso; desde el mes efectivo ya no se puede reservar con ella
  const leaveKeyFlex = myWithdrawals
    .filter((w) => withdrawalIsCurrent(w, profile))
    .reduce((mn, w) => Math.min(mn, w.effective_year * 12 + w.effective_month), Infinity);
  const flexBlockedOn = (dateStr) =>
    isFlex &&
    leaveKeyFlex !== Infinity &&
    parseInt(dateStr.slice(0, 4)) * 12 + parseInt(dateStr.slice(5, 7)) >= leaveKeyFlex;
  const activePasses = passes.filter(
    (p) =>
      p.status === 'validated' && p.sessions_used < p.total_sessions && p.valid_until >= todayISO,
  );
  // Cupo flexible: se cuenta por el mes de la CLASE (no por el mes actual)
  function flexLeftIn(dateStr) {
    const ref = new Date(dateStr + 'T00:00:00');
    const used = bookings.filter((b) => {
      if (b.booking_type !== 'flex') return false;
      const d = new Date(b.session_date + 'T00:00:00');
      return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth();
    }).length;
    return Math.max(0, FLEX_MONTHLY_SESSIONS - used);
  }
  function spotsFor(g, date) {
    const { cancels: cancelsThatDay, bookings: bookingsThatDay } = occCounts(occupancy, g.id, date);
    return capOf(g) - (g.current_count || 0) + cancelsThatDay - bookingsThatDay;
  }
  const weekDates = useMemo(() => {
    const freshTodayISO = toLocalISO(new Date());
    const base = freshTodayISO < COURSE_START ? new Date(COURSE_START + 'T00:00:00') : new Date();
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
        if (g.day !== dow) return;
        if (g.start_date && date < g.start_date) return;
        if (hoursUntil(date, g.time_start) < 3) return;
        if (spotsFor(g, date) <= 0) return;
        (m[date] = m[date] || []).push(g);
      });
    });
    return m;
  }, [weekDates, groups, occupancy]);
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
  const flexRefDate = selectedInfo ? selectedInfo.date : weekDates[0];
  const flexRemaining = flexLeftIn(flexRefDate);
  const flexRefMonthName = MN[new Date(flexRefDate + 'T00:00:00').getMonth() + 1];
  async function book() {
    setMsg('');
    if (!selectedInfo) {
      setMsg('Elige una sesión del calendario.');
      return;
    }
    if (busy) return;
    if (useType === 'flex' && flexBlockedOn(selectedInfo.date)) {
      setMsg(
        'Has solicitado la baja: tu suscripción flexible llega hasta el último día de ' +
          MN[((leaveKeyFlex - 2) % 12) + 1] +
          '. Para esa fecha ya no puedes reservar con ella.',
      );
      return;
    }
    setBusy(true);
    const row: any = {
      student_id: profile.id,
      group_id: selectedInfo.group.id,
      session_date: selectedInfo.date,
    };
    if (useType === 'flex') row.booking_type = 'flex';
    else {
      row.booking_type = 'bono';
      row.flex_pass_id = parseInt(useType);
    }
    const { error } = await sb.from('session_bookings').insert(row);
    setBusy(false);
    if (error) setMsg('❌ ' + error.message);
    else {
      setMsg('✅ ¡Reservado! Nos vemos en esa clase.');
      setSelected('');
      load();
    }
  }
  async function cancelBooking(b) {
    if (!window.confirm('¿Seguro que quieres cancelar esta reserva?')) return;
    setCancellingId(b.id);
    const { error } = await sb
      .from('session_bookings')
      .update({
        cancelled_at: new Date().toISOString(),
      })
      .eq('id', b.id);
    setCancellingId(null);
    if (error) {
      alert('No se ha podido cancelar: ' + error.message);
      return;
    }
    load();
  }
  const firstDate = new Date(weekDates[0] + 'T00:00:00');
  const lastDate = new Date(weekDates[4] + 'T00:00:00');
  if (!isFlex && activePasses.length === 0 && passes.length === 0) return null;
  const myUpcoming = bookings
    .filter((b) => b.session_date >= todayISO)
    .sort((a, b) => a.session_date.localeCompare(b.session_date));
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
        📅 Reservar clases
      </h3>
      {isFlex && leaveKeyFlex !== Infinity && (
        <div
          style={{
            background: '#FCE7E7',
            borderRadius: 10,
            padding: 10,
            fontSize: 13,
            marginBottom: 8,
          }}
        >
          Has solicitado la baja: puedes seguir reservando con tu suscripción flexible hasta el
          último día de <b>{MN[((leaveKeyFlex - 2) % 12) + 1]}</b>.
        </div>
      )}
      {isFlex && (
        <p
          style={{
            fontSize: 13,
            color: 'var(--gris)',
          }}
        >
          Suscripción flexible: te quedan{' '}
          <b>
            {flexRemaining} de {FLEX_MONTHLY_SESSIONS}
          </b>{' '}
          clases en {flexRefMonthName.toLowerCase()}.
        </p>
      )}
      {activePasses.map((p) => (
        <p
          key={p.id}
          style={{
            fontSize: 13,
            color: 'var(--gris)',
          }}
        >
          Bono {p.pass_type === 'bono5' ? 'de 5' : 'de 10'}: te quedan{' '}
          <b>{p.total_sessions - p.sessions_used}</b> sesiones (caduca el {p.valid_until}).
        </p>
      ))}
      <div
        style={{
          background: 'var(--fondo)',
          borderRadius: 10,
          padding: 12,
          marginBottom: 14,
        }}
      >
        <h4
          style={{
            marginTop: 0,
            marginBottom: 8,
          }}
        >
          Mis próximas reservas
        </h4>
        {myUpcoming.length === 0 && (
          <p
            style={{
              fontSize: 13,
              color: 'var(--gris)',
              margin: 0,
            }}
          >
            No tienes ninguna reserva próxima todavía — resérvala en el calendario de abajo.
          </p>
        )}
        {myUpcoming.map((b) => {
          const g = groups.find((gg) => gg.id === b.group_id);
          return (
            <div
              key={b.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '6px 0',
                borderBottom: '1px solid #E2E8F0',
                fontSize: 13,
              }}
            >
              <span>
                <b>{g?.name || 'Clase'}</b> — {b.session_date} · {g?.time_start} · {g?.teacher}{' '}
                {b.booking_type === 'bono' && (
                  <span
                    style={{
                      color: 'var(--mostaza)',
                    }}
                  >
                    (bono)
                  </span>
                )}
              </span>
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                  color: 'var(--rojo)',
                }}
                disabled={cancellingId === b.id}
                onClick={() => cancelBooking(b)}
              >
                {cancellingId === b.id ? 'Cancelando…' : 'Cancelar'}
              </button>
            </div>
          );
        })}
      </div>
      <Field label="¿Con qué quieres reservar?">
        <select value={useType} onChange={(e) => setUseType(e.target.value)}>
          {isFlex && (
            <option value="flex">
              Mi suscripción flexible ({flexRemaining} restantes en {flexRefMonthName.toLowerCase()}
              )
            </option>
          )}
          {activePasses.map((p) => (
            <option key={p.id} value={p.id}>
              Bono {p.pass_type === 'bono5' ? '5' : '10'} ({p.total_sessions - p.sessions_used}{' '}
              restantes)
            </option>
          ))}
        </select>
      </Field>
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
          onClick={() => setWeekOffset((w) => w + 1)}
        >
          Semana siguiente →
        </button>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5,1fr)',
          overflowX: 'auto',
          padding: 3,
          gap: 8,
        }}
      >
        {weekDates.map((date, i) => {
          const d = new Date(date + 'T00:00:00');
          const closed = !isSchoolDay(date);
          const sessionsThatDay = sessionsByDate[date] || [];
          return (
            <div key={date}>
              <div
                style={{
                  textAlign: 'center',
                  fontWeight: 700,
                  fontSize: 12,
                  color: 'var(--azul-oscuro)',
                  marginBottom: 6,
                  borderBottom: '2px solid var(--azul-claro)',
                  paddingBottom: 4,
                }}
              >
                {DNF[i]}
                <br />
                {d.getDate()}/{d.getMonth() + 1}
              </div>
              {closed && (
                <div
                  style={{
                    fontSize: 11,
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
                    fontSize: 11,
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
                const spots = spotsFor(g, date);
                return (
                  <div
                    key={key}
                    onClick={() => setSelected(key)}
                    style={{
                      cursor: 'pointer',
                      marginBottom: 6,
                      borderRadius: 10,
                      padding: '6px 8px',
                      background: sel ? '#FFF3D6' : '#fff',
                      border: `2px solid ${sel ? 'var(--mostaza)' : classColor(g.name)}`,
                      boxShadow: sel ? '0 0 0 3px rgba(233,168,0,0.25)' : 'none',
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
                        color: 'var(--gris)',
                      }}
                    >
                      {spots} hueco{spots !== 1 ? 's' : ''}
                    </div>
                    <SpotsBar spots={spots} cap={capOf(g)} color={classColor(g.name)} />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <div
        className="row"
        style={{
          marginTop: 10,
        }}
      >
        <button
          className="btn-primary"
          disabled={!selectedInfo || (useType === 'flex' && flexRemaining <= 0) || busy}
          onClick={book}
        >
          {busy ? 'Reservando…' : 'Reservar'}
        </button>
      </div>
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
    </div>
  );
}
