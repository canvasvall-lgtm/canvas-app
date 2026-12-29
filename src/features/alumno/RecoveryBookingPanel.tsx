import { useEffect, useMemo, useState } from 'react';
import { loadOccupancy } from '../../core/data/occupancy';
import { sb } from '../../core/supabase';
import { isSchoolDay } from '../../domain/course';
import { DNF, hoursUntil, sessionDateTime, toLocalISO } from '../../domain/dates';
import { capOf, classCategory, classColor, occCounts } from '../../domain/groups';
import {
  MAX_RECOVERY_WEEK_OFFSET,
  MIN_GROUP_FOR_RECOVERY,
  buildRecoveryCredits,
  creditsAvailableAt,
  creditsStillAvailable,
} from '../../domain/recovery';
import { COURSE_START } from '../../domain/settings';
import { SpotsBar } from '../../shared/SpotsBar';

export function RecoveryBookingPanel({ profile, groups, myGroupIds }) {
  const [busy, setBusy] = useState(false);
  const [cancellations, setCancellations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [allMyRecoveryBookings, setAllMyRecoveryBookings] = useState([]);
  const [occupancy, setOccupancy] = useState([]);
  const [cancelledSessions, setCancelledSessions] = useState([]);
  const [manualCredits, setManualCredits] = useState([]);
  const [msg, setMsg] = useState('');
  const [weekOffset, setWeekOffset] = useState(0);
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
    sb.from('session_bookings')
      .select('*')
      .eq('student_id', profile.id)
      .eq('booking_type', 'recovery')
      .then(({ data }) => setAllMyRecoveryBookings(data || []));
    loadOccupancy().then(setOccupancy);
    sb.from('cancelled_sessions')
      .select('*')
      .then(({ data }) => setCancelledSessions(data || []));
    sb.from('manual_recovery_credits')
      .select('*')
      .eq('student_id', profile.id)
      .then(({ data }) => setManualCredits(data || []));
  }
  useEffect(load, []);
  const myGroupObjs = groups.filter((g) => myGroupIds.includes(g.id));
  const myCategories = new Set(myGroupObjs.map((g) => classCategory(g.name)));
  const myRecoveryCredits = useMemo(
    () => buildRecoveryCredits(cancellations, manualCredits),
    [cancellations, manualCredits],
  );
  // Recuperaciones que gastan crédito: las no canceladas, o canceladas con menos de 24h de aviso
  const spentRecoveryDates = useMemo(
    () =>
      allMyRecoveryBookings
        .filter((b) => {
          // Si la academia cancela esa clase, la recuperación no gasta crédito
          if (
            (cancelledSessions || []).some(
              (c) => c.group_id === b.group_id && c.session_date === b.session_date,
            )
          )
            return false;
          if (!b.cancelled_at) return true;
          const g = groups.find((gg) => gg.id === b.group_id);
          const sessionStart = sessionDateTime(b.session_date, g?.time_start || '00:00');
          const cancelledAt = new Date(b.cancelled_at);
          return ((sessionStart as any) - (cancelledAt as any)) / 3600000 < 24;
        })
        .map((b) => b.session_date),
    [allMyRecoveryBookings, groups, cancelledSessions],
  );
  const totalCredits = useMemo(
    () => creditsStillAvailable(myRecoveryCredits, spentRecoveryDates, toLocalISO(new Date())),
    [myRecoveryCredits, spentRecoveryDates],
  );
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
        if ((myGroupIds || []).includes(g.id)) return;
        if ((g.current_count || 0) < MIN_GROUP_FOR_RECOVERY) return;
        if (g.day !== dow) return;
        if (g.start_date && date < g.start_date) return;
        if (!myCategories.has(classCategory(g.name))) return;
        if (hoursUntil(date, g.time_start) < 3) return;
        (m[date] = m[date] || []).push(g);
      });
      if (m[date]) m[date].sort((a, b) => a.time_start.localeCompare(b.time_start));
    });
    return m;
  }, [weekDates, groups, occupancy, myGroupIds]);
  const [selected, setSelected] = useState('');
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
    ? creditsAvailableAt(myRecoveryCredits, spentRecoveryDates, selectedInfo.date)
    : 0;
  async function bookRecovery() {
    setMsg('');
    if (!selectedInfo) {
      setMsg('Elige una sesión del calendario.');
      return;
    }
    if (busy) return;
    setBusy(true);
    const { error } = await sb.from('session_bookings').insert({
      student_id: profile.id,
      group_id: selectedInfo.group.id,
      session_date: selectedInfo.date,
      booking_type: 'recovery',
    });
    setBusy(false);
    if (error) setMsg('❌ ' + error.message);
    else {
      setMsg(
        `✅ ¡Reservado! Tu clase de recuperación en "${selectedInfo.group.name}" el ${selectedInfo.date} ya aparece abajo, en "Mis recuperaciones reservadas".`,
      );
      setSelected('');
      load();
    }
  }
  async function undoBooking(b) {
    const g = groups.find((gg) => gg.id === b.group_id);
    const sessionStart = sessionDateTime(b.session_date, g?.time_start || '00:00');
    const noticeHours = ((sessionStart as any) - (new Date() as any)) / 3600000;
    const academyCancelled = (cancelledSessions || []).some(
      (c) => c.group_id === b.group_id && c.session_date === b.session_date,
    );
    const willLoseCredit = noticeHours < 24 && !academyCancelled;
    if (
      !window.confirm(
        willLoseCredit
          ? `Quedan menos de 24 horas para esa clase — si deshaces la reserva ahora, PERDERÁS el crédito de recuperación (no podrás usarlo en otra clase). ¿Aun así quieres deshacerla?`
          : `¿Deshacer tu recuperación en "${g?.name}" el ${b.session_date}? Como faltan más de 24h, recuperarás el crédito para poder usarlo en otra clase.`,
      )
    )
      return;
    setMsg('');
    const { error } = await sb
      .from('session_bookings')
      .update({
        cancelled_at: new Date().toISOString(),
      })
      .eq('id', b.id);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setMsg(
      willLoseCredit
        ? 'Reserva deshecha. Como era con menos de 24h de antelación, el crédito no se recupera.'
        : 'Reserva deshecha. Tu crédito vuelve a estar disponible.',
    );
    load();
  }
  const firstDate = new Date(weekDates[0] + 'T00:00:00');
  const lastDate = new Date(weekDates[4] + 'T00:00:00');
  const myRecoveryBookings = bookings.filter((b) => b.booking_type === 'recovery');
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
        Recuperar una clase o canjear un bono
      </h3>
      <p
        style={{
          fontSize: 13,
          color: 'var(--gris)',
        }}
      >
        Créditos de recuperación disponibles: <b>{totalCredits}</b>. Reglas: cada falta te da 30
        días para recuperar la clase (solo se ofrecen clases con al menos 2 inscritos), puedes
        reservar hasta 3 horas antes de la sesión, solo en la semana en curso o la siguiente, y solo
        dentro de tu misma categoría (los niños recuperan con niños — infantil, juvenil o manos
        creativas —, los adultos con adultos o acuarela, y aerografía solo entre sí). Verás también
        las clases completas (en gris, sin hueco), pero solo podrás seleccionar las que tengan sitio
        libre. Si reservas una recuperación y luego no puedes ir, puedes deshacerla más abajo — si
        lo haces con más de 24h de antelación recuperas el crédito, pero si lo haces con menos de
        24h lo pierdes.
      </p>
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
      {weekOffset >= MAX_RECOVERY_WEEK_OFFSET && (
        <p
          style={{
            fontSize: 11,
            color: 'var(--gris)',
            textAlign: 'center',
            marginTop: -6,
          }}
        >
          Solo se puede recuperar en la semana en curso o en la siguiente.
        </p>
      )}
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
                {new Date(date + 'T00:00:00').getDate()}/
                {new Date(date + 'T00:00:00').getMonth() + 1}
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
                const full = spots <= 0;
                return (
                  <div
                    key={key}
                    onClick={() => {
                      if (!full) setSelected(key);
                    }}
                    style={{
                      cursor: full ? 'default' : 'pointer',
                      marginBottom: 6,
                      borderRadius: 10,
                      padding: '6px 8px',
                      background: full ? '#F3F4F6' : sel ? '#FFF3D6' : '#fff',
                      border: `2px solid ${full ? '#D5DEE8' : sel ? 'var(--mostaza)' : classColor(g.name)}`,
                      boxShadow: sel ? '0 0 0 3px rgba(233,168,0,0.25)' : 'none',
                      opacity: full ? 0.7 : 1,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 12,
                        color: full ? 'var(--gris)' : 'inherit',
                      }}
                    >
                      {g.name}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: full ? 'var(--gris)' : classColor(g.name),
                      }}
                    >
                      {g.teacher} · {g.time_start}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: full ? 'var(--rojo)' : 'var(--gris)',
                        fontWeight: full ? 700 : 400,
                      }}
                    >
                      {full ? 'Completo' : `${spots} hueco${spots !== 1 ? 's' : ''}`}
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
          className="btn-secondary"
          disabled={creditsForSelectedDate <= 0 || !selectedInfo || busy}
          onClick={bookRecovery}
        >
          {busy ? 'Reservando…' : 'Reservar como recuperación'}
        </button>
      </div>
      {selectedInfo && creditsForSelectedDate <= 0 && (
        <p
          style={{
            fontSize: 12,
            color: 'var(--rojo)',
          }}
        >
          No tienes crédito de recuperación válido para esa fecha. Recuerda que cada falta te da 30
          días para recuperar la clase.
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
      {myRecoveryBookings.length > 0 && (
        <div
          style={{
            marginTop: 16,
            borderTop: '1px solid #EEF2F8',
            paddingTop: 10,
          }}
        >
          <h4
            style={{
              marginTop: 0,
              marginBottom: 6,
            }}
          >
            Mis recuperaciones reservadas
          </h4>
          {myRecoveryBookings.map((b) => {
            const g = groups.find((gg) => gg.id === b.group_id);
            const academyCancelled = (cancelledSessions || []).some(
              (c) => c.group_id === b.group_id && c.session_date === b.session_date,
            );
            return (
              <div
                key={b.id}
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
                  {g?.name} · {b.session_date} · {g?.time_start}
                  {academyCancelled && (
                    <span
                      style={{
                        display: 'block',
                        color: 'var(--rojo)',
                        fontWeight: 700,
                        fontSize: 12,
                      }}
                    >
                      🚫 Esta clase se ha cancelado. No gastas crédito: puedes reservar otra
                      recuperación.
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
                  onClick={() => undoBooking(b)}
                >
                  Deshacer
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
