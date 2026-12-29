import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { sbAll } from '../../core/data/queries';
import { sb } from '../../core/supabase';
import { closureLabelFor, isSchoolDay } from '../../domain/course';
import { DNF, MN, ageFromBirthdate, isBirthday, toLocalISO, todayISO } from '../../domain/dates';
import { capOf } from '../../domain/groups';
import { getMissingAttendance, getTeacherNotifications } from '../../domain/notifications';
import { COURSE_START } from '../../domain/settings';
import { BottomNav } from '../../shared/BottomNav';
import { Logo } from '../../shared/Logo';
import { NotificationBell } from '../../shared/NotificationBell';
import { ArtChallengeView } from '../alumno/ArtChallengeView';
import { CalendarInfoBanner } from '../alumno/CalendarInfoBanner';
import { ConditionsAndPricingView } from '../comun/ConditionsAndPricingView';
import { HelpGuide } from '../comun/HelpGuide';
import { MaterialRequestsView } from '../comun/MaterialRequestsView';
import { SessionModal } from '../comun/SessionModal';
import { CleaningView } from '../direccion/otros/CleaningView';
import { KeyCodeCard } from '../direccion/otros/KeyCodeCard';
import { MyHoursPanel } from './MyHoursPanel';
import { TeacherGroupCard } from './TeacherGroupCard';
import { TeacherKeyBanner } from './TeacherKeyBanner';
import { TeacherWorkshopsView } from './TeacherWorkshopsView';

export function TeacherApp({ profile, onLogout }) {
  const [tab, setTabRaw] = useState(() => sessionStorage.getItem('canvas_tab_teacher') || 'mine');
  function setTab(t) {
    setTabRaw(t);
    try {
      sessionStorage.setItem('canvas_tab_teacher', t);
    } catch (e) {}
  }
  const [groups, setGroups] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [extraEnrollments, setExtraEnrollments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [rates, setRates] = useState([]);
  const [tiers, setTiers] = useState([]);
  const [session, setSession] = useState(null);
  const [selectedDate, setSelectedDate] = useState(
    todayISO < COURSE_START ? COURSE_START : todayISO,
  );
  const [withdrawals, setWithdrawals] = useState([]);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [overrides, setOverrides] = useState([]);
  const [cancelledSessions, setCancelledSessions] = useState([]);
  function load() {
    sb.from('session_teacher_overrides')
      .select('*')
      .then(({ data }) => setOverrides(data || []));
    sb.from('cancelled_sessions')
      .select('*')
      .then(({ data }) => setCancelledSessions(data || []));
    sb.from('groups')
      .select('*')
      .order('day')
      .then(({ data }) => setGroups(data || []));
    sb.from('profiles')
      .select('*')
      .then(({ data }) => setProfiles(data || []));
    sb.from('student_groups')
      .select('*')
      .then(({ data }) => setExtraEnrollments(data || []));
    sbAll('payments').then(({ data }) => setPayments(data || []));
    sbAll('attendance').then(({ data }) => setAttendance(data || []));
    sb.from('teacher_rates')
      .select('*')
      .then(({ data }) => setRates(data || []));
    sb.from('incentive_tiers')
      .select('*')
      .then(({ data }) => setTiers(data || []));
    sb.from('withdrawal_requests')
      .select('*')
      .eq('status', 'pending')
      .eq('teacher_name', profile.teacher_name)
      .then(({ data }) => setWithdrawals(data || []));
    sb.from('family_members')
      .select('*')
      .then(({ data }) => setFamilyMembers(data || []));
  }
  useEffect(load, []);
  function refreshPaymentsAndOpen(sess) {
    sbAll('payments').then(({ data }) => setPayments(data || []));
    setSession(sess);
  }
  const [myLastCheck, setMyLastCheck] = useState(null);
  useEffect(() => {
    sb.from('profiles')
      .select('last_dashboard_visit')
      .eq('id', profile.id)
      .single()
      .then(({ data }) => setMyLastCheck(data?.last_dashboard_visit || null));
  }, []);
  const missingAttendance = useMemo(
    () => getMissingAttendance(profile, groups, overrides, cancelledSessions, attendance, 30),
    [profile, groups, overrides, cancelledSessions, attendance],
  );
  const teacherNotifItems = useMemo(() => {
    const base = getTeacherNotifications(
      profile,
      groups,
      profiles,
      extraEnrollments,
      familyMembers,
      myLastCheck,
    );
    if (missingAttendance.length > 0)
      base.unshift({
        text: `Tienes ${missingAttendance.length} clase${missingAttendance.length !== 1 ? 's' : ''} sin pasar lista`,
        urgent: true,
      });
    return base;
  }, [profile, groups, profiles, extraEnrollments, familyMembers, myLastCheck, missingAttendance]);
  const myGroups = groups.filter((g) => g.teacher === profile.teacher_name && g.active !== false);
  const selectedDow = ((new Date(selectedDate + 'T00:00:00').getDay() + 6) % 7) + 1;
  const todaysOverridesIn = overrides.filter(
    (o) => o.session_date === selectedDate && o.substitute_teacher === profile.teacher_name,
  );
  const substituteGroupsToday = groups.filter((g) =>
    todaysOverridesIn.some((o) => o.group_id === g.id),
  );
  const selectedDayClosed = !isSchoolDay(selectedDate);
  const selectedDayGroups = selectedDayClosed
    ? []
    : [
        ...myGroups.filter(
          (g) =>
            g.day === selectedDow &&
            !overrides.some((o) => o.group_id === g.id && o.session_date === selectedDate),
        ),
        ...substituteGroupsToday,
      ];
  function shiftDate(days) {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() + days);
    setSelectedDate(toLocalISO(d));
  }
  const myGroupIdsForBirthdays = groups
    .filter((g) => g.teacher === profile.teacher_name)
    .map((g) => g.id);
  const myStudentIdsForBirthdays = new Set([
    ...profiles
      .filter((p) => p.role === 'student' && myGroupIdsForBirthdays.includes(p.group_id))
      .map((p) => p.id),
    ...(extraEnrollments || [])
      .filter((e) => myGroupIdsForBirthdays.includes(e.group_id))
      .map((e) => e.student_id),
  ]);
  const birthdaysToday = [
    ...profiles.filter(
      (p) => p.role === 'student' && myStudentIdsForBirthdays.has(p.id) && isBirthday(p.birthdate),
    ),
    ...(familyMembers || []).filter(
      (f) => myGroupIdsForBirthdays.includes(f.group_id) && isBirthday(f.birthdate),
    ),
  ];
  const myLowOccupancyGroups = groups.filter(
    (g) => g.teacher === profile.teacher_name && (g.current_count || 0) <= 2,
  );
  return (
    <div>
      <div className="topbar">
        <Logo size={30} dark />
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <NotificationBell profile={profile} items={teacherNotifItems} />
          <button className="btn-ghost" onClick={onLogout}>
            Salir
          </button>
        </div>
      </div>
      <div className="container">
        <h2
          style={{
            color: 'var(--azul-oscuro)',
          }}
        >
          Hola, {profile.display_name} 👋
        </h2>
        <TeacherKeyBanner teacherName={profile.teacher_name} />
        <CalendarInfoBanner />
        {myLowOccupancyGroups.length > 0 && (
          <div
            className="card"
            style={{
              marginBottom: 14,
              borderLeft: '4px solid var(--mostaza)',
              background: '#FFF3D6',
            }}
          >
            {myLowOccupancyGroups.map((g) => (
              <div key={g.id} style={{ fontSize: 13, color: '#6a4b00' }}>
                ⚠️ {DNF[g.day - 1]} {g.time_start} · <b>{g.name}</b> tiene pocos alumnos (
                {g.current_count || 0}/{capOf(g)}) — podría no llegar a salir si no se anima más
                gente.
              </div>
            ))}
          </div>
        )}
        {birthdaysToday.length > 0 && (
          <div
            className="card"
            style={{
              marginBottom: 14,
              borderLeft: '4px solid var(--mostaza)',
            }}
          >
            {birthdaysToday.map((b) => (
              <div key={b.id}>
                🎂 ¡Hoy es el cumpleaños de <b>{b.display_name}</b> ({ageFromBirthdate(b.birthdate)}{' '}
                años)!
              </div>
            ))}
          </div>
        )}
        {withdrawals.length > 0 && (
          <div
            className="card"
            style={{
              marginBottom: 14,
              borderLeft: '4px solid var(--rojo)',
            }}
          >
            {withdrawals.map((w) => {
              const s = profiles.find((p) => p.id === w.student_id);
              return (
                <div key={w.id}>
                  🔔 <b>{s?.display_name || 'Un alumno/a'}</b> ha solicitado la baja, efectiva desde{' '}
                  {MN[w.effective_month]} {w.effective_year}.
                </div>
              );
            })}
          </div>
        )}
        {tab === 'mine' && (
          <React.Fragment>
            {missingAttendance.length > 0 && (
              <div
                className="card"
                style={{
                  marginBottom: 14,
                  borderLeft: '4px solid var(--rojo)',
                  background: '#FCE7E7',
                }}
              >
                <div style={{ fontWeight: 800, color: 'var(--rojo)', marginBottom: 8 }}>
                  ⏰ Se te ha olvidado pasar lista
                </div>
                {missingAttendance.map((m, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 0',
                      borderBottom: i < missingAttendance.length - 1 ? '1px solid #f5c6c6' : 'none',
                      fontSize: 13,
                    }}
                  >
                    <span>
                      {m.date} — {m.group.name} ({m.group.time_start})
                    </span>
                    <button
                      className="btn-secondary"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => refreshPaymentsAndOpen({ group: m.group, date: m.date })}
                    >
                      Pasar lista
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div
              className="card"
              style={{
                marginBottom: 14,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <button className="btn-ghost" onClick={() => shiftDate(-1)}>
                ← Día anterior
              </button>
              <div
                style={{
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    color: 'var(--azul-oscuro)',
                  }}
                >
                  {DNF[selectedDow - 1]}
                </div>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  style={{
                    border: 'none',
                    textAlign: 'center',
                    fontSize: 13,
                    color: 'var(--gris)',
                  }}
                />
              </div>
              <button className="btn-ghost" onClick={() => shiftDate(1)}>
                Día siguiente →
              </button>
            </div>
            {selectedDayGroups.length === 0 ? (
              <div className="empty">
                {selectedDayClosed && closureLabelFor(selectedDate)
                  ? '🚫 Sin clase ese día — ' + closureLabelFor(selectedDate)
                  : 'No tienes clases ese día 🎨'}
              </div>
            ) : (
              selectedDayGroups.map((g) => (
                <TeacherGroupCard
                  key={g.id}
                  group={g}
                  date={selectedDate}
                  substitutionNote={
                    todaysOverridesIn.some((o) => o.group_id === g.id)
                      ? `Hoy sustituyes a ${g.teacher}`
                      : null
                  }
                  profiles={profiles}
                  extraEnrollments={extraEnrollments}
                  familyMembers={familyMembers}
                  groups={groups}
                  onTakeAttendance={() =>
                    refreshPaymentsAndOpen({
                      group: g,
                      date: selectedDate,
                    })
                  }
                />
              ))
            )}
          </React.Fragment>
        )}
        {tab === 'all' &&
          myGroups.map((g) => (
            <TeacherGroupCard
              key={g.id}
              group={g}
              profiles={profiles}
              extraEnrollments={extraEnrollments}
              familyMembers={familyMembers}
              groups={groups}
              showDay
            />
          ))}
        {tab === 'hours' && (
          <MyHoursPanel
            teacherName={profile.teacher_name}
            groups={groups}
            attendance={attendance}
            rates={rates}
            tiers={tiers}
            profiles={profiles}
            extraEnrollments={extraEnrollments}
            familyMembers={familyMembers}
            cancelledSessions={cancelledSessions}
          />
        )}
        {tab === 'talleres' && <TeacherWorkshopsView teacherName={profile.teacher_name} />}
        {tab === 'reto' && <ArtChallengeView />}
        {tab === 'materiales' && (
          <MaterialRequestsView viewerName={profile.teacher_name} isCEO={false} />
        )}
        {tab === 'limpieza' && <CleaningView myName={profile.teacher_name} />}
        {tab === 'llaves' && <KeyCodeCard isCEO={false} />}
        {tab === 'condiciones' && <HelpGuide role="teacher" />}
        {tab === 'condiciones' && <ConditionsAndPricingView groups={groups} />}
      </div>
      <BottomNav
        items={[
          { key: 'mine', icon: '📅', label: 'Hoy' },
          { key: 'all', icon: '🗂️', label: 'Todas' },
          { key: 'hours', icon: '⏱️', label: 'Mis horas' },
          { key: 'talleres', icon: '🎨', label: 'Talleres' },
          { key: 'reto', icon: '🖼️', label: 'El Reto' },
          { key: 'materiales', icon: '🧺', label: 'Pedidos' },
          { key: 'limpieza', icon: '🧹', label: 'Limpieza' },
          { key: 'llaves', icon: '🔑', label: 'Llaves' },
          { key: 'condiciones', icon: '📋', label: 'Condiciones' },
        ]}
        active={tab}
        onSelect={setTab}
      />
      {session && (
        <SessionModal
          group={session.group}
          date={session.date}
          groups={groups}
          profiles={profiles}
          extraEnrollments={extraEnrollments}
          familyMembers={familyMembers}
          payments={payments}
          teacherName={profile.teacher_name}
          onClose={() => {
            setSession(null);
            load();
          }}
        />
      )}
    </div>
  );
}
