import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { applyPendingModeChangeIfDue, healOrphanExtraClass } from '../../core/data/enrollment';
import { sbDeleteChecked } from '../../core/data/queries';
import { sb } from '../../core/supabase';
import { monthsCoveredFrom } from '../../domain/course';
import { DNF, MN, isBirthday, todayISO } from '../../domain/dates';
import {
  adjustedMonthlyTotal,
  computeDueMonth,
  computePlanTotal,
  computeTotalFee,
  monthsForPlan,
  newStudentEnrollmentFee,
  ownFeeOf,
} from '../../domain/fees';
import { safeFileName } from '../../domain/files';
import { ageWarningForGroup, capOf, classColor } from '../../domain/groups';
import { getStudentNotifications } from '../../domain/notifications';
import { ACADEMY_WHATSAPP, COURSE_START, IBAN } from '../../domain/settings';
import { BirthdayBanner } from '../../shared/BirthdayBanner';
import { BottomNav } from '../../shared/BottomNav';
import { Logo } from '../../shared/Logo';
import { NotificationBell } from '../../shared/NotificationBell';
import { ConditionsAndPricingView } from '../comun/ConditionsAndPricingView';
import { HelpGuide } from '../comun/HelpGuide';
import { WeeklyTimetable } from '../comun/WeeklyTimetable';
import { ArtChallengeView } from './ArtChallengeView';
import { BuyBonoView } from './BuyBonoView';
import { CalendarInfoBanner } from './CalendarInfoBanner';
import { ClassNotesForStudent } from './ClassNotesForStudent';
import { FamilyManagementView } from './FamilyManagementView';
import { FlexBookingPanel } from './FlexBookingPanel';
import { MaterialsShopStudentView } from './MaterialsShopStudentView';
import { MyContactDataView } from './MyContactDataView';
import { MySessionsPanel } from './MySessionsPanel';
import { PaymentProgressCalendar } from './PaymentProgressCalendar';
import { RecoveryBookingPanel } from './RecoveryBookingPanel';
import { StudentWorkshopsView } from './StudentWorkshopsView';
import { SubscriptionModeSwitcher } from './SubscriptionModeSwitcher';
import { WithdrawFromAcademyView } from './WithdrawFromAcademyView';

export function StudentApp({ profile, onLogout }) {
  const [tab, setTabRaw] = useState(() => sessionStorage.getItem('canvas_tab') || 'clase');
  function setTab(t) {
    setTabRaw(t);
    try {
      sessionStorage.setItem('canvas_tab', t);
    } catch (e) {}
  }
  const [reloadedWhileUploading] = useState(() => {
    try {
      const flag = sessionStorage.getItem('canvas_uploading_hint');
      if (flag) sessionStorage.removeItem('canvas_uploading_hint');
      return !!flag;
    } catch (e) {
      return false;
    }
  });
  const [group, setGroup] = useState(null);
  const [allGroups, setAllGroups] = useState([]);
  const [extraGroupIds, setExtraGroupIds] = useState([]);
  const [extraGroups, setExtraGroups] = useState([]);
  const [payments, setPayments] = useState([]);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState('');
  const [addingClass, setAddingClass] = useState(false);
  const [confirmingAddClass, setConfirmingAddClass] = useState(false);
  const [newGroupChoice, setNewGroupChoice] = useState(null);
  const [addMsg, setAddMsg] = useState('');
  const [familyMembers, setFamilyMembers] = useState([]);
  function loadFamily() {
    sb.from('family_members')
      .select('*')
      .eq('parent_id', profile.id)
      .order('created_at')
      .then(({ data }) => setFamilyMembers(data || []));
  }
  function loadExtra(all) {
    sb.from('student_groups')
      .select('*')
      .eq('student_id', profile.id)
      .then(({ data }) => {
        const rows = data || [];
        setExtraGroupIds(rows);
        setExtraGroups(rows.map((r) => all.find((g) => g.id === r.group_id)).filter(Boolean));
      });
  }
  useEffect(() => {
    applyPendingModeChangeIfDue(profile, () => window.location.reload());
    healOrphanExtraClass(profile, () => window.location.reload());
    if (profile.group_id)
      sb.from('groups')
        .select('*')
        .eq('id', profile.group_id)
        .single()
        .then(({ data }) => setGroup(data));
    sb.from('groups')
      .select('*')
      .then(({ data }) => {
        const all = data || [];
        setAllGroups(all);
        loadExtra(all);
      });
    sb.from('payments')
      .select('*')
      .eq('student_id', profile.id)
      .order('year', {
        ascending: false,
      })
      .order('month', {
        ascending: false,
      })
      .then(({ data }) => setPayments(data || []));
    loadFamily();
  }, []);
  const dueInfo = computeDueMonth(profile, payments);
  const duePaymentYear = dueInfo?.year;
  const duePaymentMonth = dueInfo?.month;
  const allPaidUp = dueInfo === null;
  const thisMonthPayment = dueInfo
    ? payments.find((p) => p.year === duePaymentYear && p.month === duePaymentMonth)
    : null;
  const myGroupIds = [profile.group_id, ...extraGroups.map((g) => g.id)].filter(Boolean);
  const [myLastCheck, setMyLastCheck] = useState(null);
  const [myClassNotes, setMyClassNotes] = useState([]);
  useEffect(() => {
    sb.from('profiles')
      .select('last_dashboard_visit')
      .eq('id', profile.id)
      .single()
      .then(({ data }) => setMyLastCheck(data?.last_dashboard_visit || null));
  }, []);
  useEffect(() => {
    if (myGroupIds.length === 0) {
      setMyClassNotes([]);
      return;
    }
    sb.from('class_notes')
      .select('*')
      .in('group_id', myGroupIds)
      .then(({ data }) => setMyClassNotes(data || []));
  }, [myGroupIds.join(',')]);
  const studentNotifItems = useMemo(
    () => getStudentNotifications(profile, group, extraGroups, payments, myClassNotes, myLastCheck),
    [profile, group, extraGroups, payments, myClassNotes, myLastCheck],
  );
  const studentBottomItems = [
    { key: 'clase', icon: '🎨', label: 'Mi clase' },
    { key: 'pagos', icon: '💳', label: 'Pagos' },
    { key: 'recuperar', icon: '🔁', label: 'Recup.' },
    ...(myGroupIds.length > 0 ? [{ key: 'avisos', icon: '📣', label: 'Avisos' }] : []),
    { key: 'mas', icon: '⋯', label: 'Más' },
  ];
  function handleBottomSelect(key) {
    if (key === 'mas')
      setTab(
        ['misdatos', 'tienda', 'condiciones', 'reto', 'talleres'].includes(tab) ? tab : 'misdatos',
      );
    else setTab(key);
  }
  function hasStartedForDue(group) {
    if (!group || !group.start_date || !dueInfo) return true;
    const startKey =
      parseInt(group.start_date.slice(0, 4)) * 12 + parseInt(group.start_date.slice(5, 7));
    return startKey <= dueInfo.year * 12 + dueInfo.month;
  }
  const monthlyFee = computeTotalFee([
    ownFeeOf(profile),
    ...extraGroups.filter(hasStartedForDue).map((g) => g.fee),
    ...familyMembers
      .filter((f) => hasStartedForDue(allGroups.find((g) => g.id === f.group_id)))
      .map((f) => f.fee),
  ]);
  const monthlyFeeAdj = adjustedMonthlyTotal(
    profile.id,
    'monthly',
    duePaymentYear,
    duePaymentMonth,
    [
      { fee: ownFeeOf(profile), gid: profile.group_id },
      ...extraGroups.filter(hasStartedForDue).map((g) => ({ fee: g.fee, gid: g.id })),
      ...familyMembers
        .filter((f) => hasStartedForDue(allGroups.find((g) => g.id === f.group_id)))
        .map((f) => ({ fee: f.fee, gid: f.group_id })),
    ],
  );
  const feeIsAdjusted = monthlyFeeAdj !== monthlyFee;
  const [planType, setPlanType] = useState(profile.payment_type || 'monthly');
  const [planMsg, setPlanMsg] = useState('');
  async function changePlanType(newType) {
    setPlanType(newType);
    const { error } = await sb
      .from('profiles')
      .update({
        payment_type: newType,
      })
      .eq('id', profile.id);
    setPlanMsg(error ? '❌ ' + error.message : '✅ Periodicidad actualizada.');
  }
  const pendingEnrollmentFee =
    profile.enrollment_fee > 0 && !profile.enrollment_fee_paid ? profile.enrollment_fee : 0;
  const totalFee =
    (planType === 'monthly'
      ? monthlyFeeAdj
      : computePlanTotal(monthlyFee, planType, duePaymentYear, duePaymentMonth)) +
    pendingEnrollmentFee;
  const planMonths = monthsForPlan(planType, duePaymentYear, duePaymentMonth).length;
  const hasDiscount = 1 + extraGroups.length + familyMembers.length >= 2;
  async function addClass(g) {
    setAddMsg('');
    const { error } = await sb.from('student_groups').insert({
      student_id: profile.id,
      group_id: g.id,
    });
    if (error) {
      setAddMsg(error.message);
      return;
    }
    setAddMsg('¡Clase añadida!');
    sb.from('groups')
      .select('*')
      .then(({ data }) => {
        const all = data || [];
        setAllGroups(all);
        loadExtra(all);
      });
  }
  async function confirmAddClass() {
    if (!newGroupChoice) return;
    if (confirmingAddClass) return;
    setConfirmingAddClass(true);
    setAddMsg('');
    if (!group) {
      const update: any = {
        group_id: newGroupChoice.id,
        fee: newGroupChoice.fee,
      };
      const enrFee = newStudentEnrollmentFee(profile);
      if (enrFee !== null) {
        update.enrollment_fee = enrFee;
        update.enrollment_fee_paid = false;
      }
      if (!profile.payment_type) update.payment_type = 'monthly';
      if (newGroupChoice.start_date) {
        const gY = parseInt(newGroupChoice.start_date.slice(0, 4)),
          gM = parseInt(newGroupChoice.start_date.slice(5, 7));
        const currentStart =
          (profile.enrollment_start_year || 0) * 12 + (profile.enrollment_start_month || 0);
        if (gY * 12 + gM > currentStart) {
          update.enrollment_start_year = gY;
          update.enrollment_start_month = gM;
        }
      }
      const { error } = await sb.from('profiles').update(update).eq('id', profile.id);
      if (error) {
        setAddMsg(error.message);
        setConfirmingAddClass(false);
        return;
      }
      Object.assign(profile, update);
      setGroup(newGroupChoice);
      sb.from('groups')
        .select('*')
        .then(({ data }) => {
          const all = data || [];
          setAllGroups(all);
          loadExtra(all);
        });
    } else {
      await addClass(newGroupChoice);
    }
    setConfirmingAddClass(false);
    setAddingClass(false);
    setNewGroupChoice(null);
  }
  async function removeClass(row, groupName) {
    if (
      !window.confirm(
        `¿Seguro que quieres darte de baja de "${groupName}"? Perderás tu plaza en esa clase.`,
      )
    )
      return;
    const { error } = await sbDeleteChecked(sb.from('student_groups').delete().eq('id', row.id));
    if (error) {
      alert('No se ha podido dar de baja: ' + error.message);
      return;
    }
    sb.from('groups')
      .select('*')
      .then(({ data }) => {
        const all = data || [];
        setAllGroups(all);
        loadExtra(all);
      });
  }
  async function removeAnyClass(groupId, groupName, isPrimary) {
    if (
      !window.confirm(
        `¿Seguro que quieres darte de baja de "${groupName}"? Perderás tu plaza en esa clase.`,
      )
    )
      return;
    // Consultamos siempre el dato real en este momento, nunca una copia guardada que pueda estar desactualizada
    const { data: freshExtras } = await sb
      .from('student_groups')
      .select('*')
      .eq('student_id', profile.id);
    const currentExtras = freshExtras || [];
    if (!isPrimary) {
      const row = currentExtras.find((r) => r.group_id === groupId);
      if (row) {
        const { error } = await sbDeleteChecked(
          sb.from('student_groups').delete().eq('id', row.id),
        );
        if (error) {
          alert('No se ha podido dar de baja: ' + error.message);
          return;
        }
      }
    } else {
      if (currentExtras.length > 0) {
        const promoted = currentExtras[0];
        const promotedGroup = allGroups.find((g) => g.id === promoted.group_id);
        const { error: updErr } = await sb
          .from('profiles')
          .update({ group_id: promoted.group_id, fee: promotedGroup?.fee || 0 })
          .eq('id', profile.id);
        if (updErr) {
          alert('No se ha podido dar de baja: ' + updErr.message);
          return;
        }
        const { error: delErr } = await sbDeleteChecked(
          sb.from('student_groups').delete().eq('id', promoted.id),
        );
        if (delErr) {
          alert('No se ha podido dar de baja: ' + delErr.message);
          return;
        }
      } else {
        const { error } = await sb.from('profiles').update({ group_id: null }).eq('id', profile.id);
        if (error) {
          alert('No se ha podido dar de baja: ' + error.message);
          return;
        }
      }
    }
    window.location.reload();
  }
  async function sendViaWhatsApp() {
    setMsg('');
    const months = monthsCoveredFrom(duePaymentYear, duePaymentMonth, planMonths);
    const rows = months.map((m, i) => ({
      student_id: profile.id,
      year: m.year,
      month: m.month,
      status: 'whatsapp',
      amount: i === 0 ? totalFee : 0,
      upload_date: todayISO,
    }));
    const { error: payErr } = await sb
      .from('payments')
      .upsert(rows, { onConflict: 'student_id,year,month' });
    if (payErr) {
      setMsg('❌ Error guardando el aviso: ' + payErr.message);
      return;
    }
    const mesTexto =
      planMonths > 1 ? `${MN[duePaymentMonth]} (cubre ${planMonths} meses)` : MN[duePaymentMonth];
    const texto = encodeURIComponent(
      `Hola, soy ${profile.display_name}. Te mando el justificante del pago de ${mesTexto} por WhatsApp porque no he podido subirlo en la app.`,
    );
    window.open(`https://wa.me/${ACADEMY_WHATSAPP}?text=${texto}`, '_blank');
    setMsg(
      '✅ Se ha abierto WhatsApp — adjunta ahí la foto del justificante y envíala. Ya hemos dejado anotado en tu cuenta que avisas por esta vía.',
    );
    sb.from('payments')
      .select('*')
      .eq('student_id', profile.id)
      .order('year', { ascending: false })
      .then(({ data }) => setPayments(data || []));
  }
  async function upload() {
    if (!file) {
      setMsg('Elige un archivo primero.');
      return;
    }
    setMsg('Subiendo…');
    setUploading(true);
    try {
      const path = `${profile.id}/${duePaymentYear}-${duePaymentMonth}-${Date.now()}-${safeFileName(file.name)}`;
      const { error: upErr } = await sb.storage.from('receipts').upload(path, file);
      if (upErr) {
        setMsg('❌ Error al subir: ' + upErr.message);
        return;
      }
      const months = monthsCoveredFrom(duePaymentYear, duePaymentMonth, planMonths);
      const rows = months.map((m, i) => ({
        student_id: profile.id,
        year: m.year,
        month: m.month,
        status: 'uploaded',
        filename: file.name,
        file_path: path,
        amount: i === 0 ? totalFee : 0,
        enrollment_fee_included: i === 0 ? pendingEnrollmentFee : 0,
        upload_date: todayISO,
      }));
      const { error: payErr } = await sb.from('payments').upsert(rows, {
        onConflict: 'student_id,year,month',
      });
      if (payErr) {
        setMsg('❌ Error guardando el pago: ' + payErr.message);
        return;
      }
      setMsg(
        planMonths > 1
          ? `✅ ¡Justificante subido! Cubre ${planMonths} meses — en cuanto lo validemos, los verás todos actualizados.`
          : '✅ ¡Justificante subido! En cuanto lo validemos verás el estado actualizado.',
      );
      sb.from('payments')
        .select('*')
        .eq('student_id', profile.id)
        .order('year', {
          ascending: false,
        })
        .then(({ data }) => setPayments(data || []));
    } catch (e) {
      setMsg(
        '❌ Ha ocurrido un error inesperado: ' +
          (e?.message || JSON.stringify(e)) +
          '. Vuelve a intentarlo, y si persiste, avísanos.',
      );
    } finally {
      setUploading(false);
    }
  }
  return (
    <div>
      <div className="topbar">
        <Logo size={30} dark />
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <NotificationBell profile={profile} items={studentNotifItems} />
          <button className="btn-ghost" onClick={onLogout}>
            Salir
          </button>
        </div>
      </div>
      <div className="container">
        {isBirthday(profile.birthdate) && <BirthdayBanner name={profile.display_name} />}
        {!profile.guardian_phone && (
          <div
            className="card"
            style={{
              marginBottom: 14,
              background: '#FFF3D6',
              border: '2px solid var(--mostaza)',
              cursor: 'pointer',
            }}
            onClick={() => setTab('misdatos')}
          >
            ⚠️ <b>Faltan algunos datos del perfil por rellenar</b> — toca aquí para completarlos en
            "Mis datos" (necesitamos un teléfono de contacto).
          </div>
        )}
        {reloadedWhileUploading && (
          <div
            className="card"
            style={{
              marginBottom: 14,
              background: '#FFF3D6',
              border: '2px solid var(--mostaza)',
            }}
          >
            📱 Parece que tu móvil ha recargado la página justo al elegir el archivo — es algo del
            propio teléfono, no de tu cuenta. Ve a la pestaña <b>Pagos</b> y vuelve a intentarlo;
            normalmente funciona a la segunda.
          </div>
        )}
        <h2
          style={{
            color: 'var(--azul-oscuro)',
            marginBottom: 10,
          }}
        >
          ¡Hola, {profile.display_name.split(' ')[0]}! 👋
        </h2>
        {myGroupIds.length > 0 && (
          <CalendarInfoBanner
            enrollmentStartYear={profile.enrollment_start_year}
            enrollmentStartMonth={profile.enrollment_start_month}
          />
        )}
        {['misdatos', 'tienda', 'condiciones', 'reto', 'talleres'].includes(tab) && (
          <div className="subnav">
            <div
              className={'subnav-item' + (tab === 'misdatos' ? ' active' : '')}
              onClick={() => setTab('misdatos')}
            >
              👤 Mis datos
            </div>
            <div
              className={'subnav-item' + (tab === 'talleres' ? ' active' : '')}
              onClick={() => setTab('talleres')}
            >
              🎨 Talleres
            </div>
            <div
              className={'subnav-item' + (tab === 'tienda' ? ' active' : '')}
              onClick={() => setTab('tienda')}
            >
              🛍️ Tienda
            </div>
            <div
              className={'subnav-item' + (tab === 'reto' ? ' active' : '')}
              onClick={() => setTab('reto')}
            >
              🎨 El Reto
            </div>
            <div
              className={'subnav-item' + (tab === 'condiciones' ? ' active' : '')}
              onClick={() => setTab('condiciones')}
            >
              📋 Condiciones
            </div>
          </div>
        )}
        {tab === 'reto' && <ArtChallengeView />}
        {tab === 'clase' && (
          <SubscriptionModeSwitcher profile={profile} onChanged={() => window.location.reload()} />
        )}
        {tab === 'clase' && (
          <div
            className="card"
            style={{
              marginBottom: 14,
            }}
          >
            {profile.group_id ? (
              group ? (
                <React.Fragment>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <p style={{ margin: 0 }}>
                      Clase de <b>{profile.display_name}</b>: <b>{group.name}</b> —{' '}
                      {DNF[group.day - 1]} {group.time_start}-{group.time_end} con{' '}
                      <b
                        style={{
                          color: classColor(group.name),
                        }}
                      >
                        {group.teacher}
                      </b>
                    </p>
                    <button
                      className="btn-ghost"
                      style={{ padding: '4px 10px', fontSize: 12, flexShrink: 0 }}
                      onClick={() => removeAnyClass(group.id, group.name, true)}
                    >
                      Quitar esta clase
                    </button>
                  </div>
                  {(() => {
                    const w = ageWarningForGroup(profile.birthdate, group);
                    return (
                      w && (
                        <div
                          style={{
                            background: '#FCE7E7',
                            border: '2px solid var(--rojo)',
                            borderRadius: 10,
                            padding: 12,
                            marginTop: 8,
                            fontSize: 13,
                            color: 'var(--rojo)',
                          }}
                        >
                          ⚠️ Estás inscrito/a en un grupo cuya edad no corresponde a la que tenemos
                          registrada — {w.replace('⚠️ ', '')}
                        </div>
                      )
                    );
                  })()}
                  {(group.current_count || 0) <= 2 && (
                    <div
                      style={{
                        background: '#FFF3D6',
                        border: '2px solid var(--mostaza)',
                        borderRadius: 10,
                        padding: 12,
                        marginTop: 8,
                        fontSize: 13,
                        color: '#6a4b00',
                      }}
                    >
                      ⚠️ Este grupo tiene pocos alumnos apuntados ({group.current_count || 0}/
                      {capOf(group)}). Si no se anima más gente, es posible que no llegue a salir y
                      tengamos que cancelarlo — te avisaríamos con tiempo.
                    </div>
                  )}
                  {group.start_date > COURSE_START && (
                    <div
                      style={{
                        background: '#E4F7EC',
                        border: '2px solid var(--verde)',
                        borderRadius: 10,
                        padding: 12,
                        marginTop: 8,
                        fontSize: 13,
                      }}
                    >
                      📅 Esta clase concreta empieza el <b>{group.start_date}</b> (más tarde que el
                      resto del curso) — tu primer pago es el de{' '}
                      {MN[profile.enrollment_start_month || parseInt(group.start_date.slice(5, 7))]}
                      , no septiembre.
                    </div>
                  )}
                </React.Fragment>
              ) : (
                <div style={{ fontSize: 13, color: 'var(--gris)' }}>
                  Cargando los datos de tu clase…
                </div>
              )
            ) : profile.enrollment_mode === 'flex' ? (
              <div
                style={{
                  background: '#E4F7EC',
                  border: '2px solid var(--verde)',
                  borderRadius: 10,
                  padding: 14,
                  marginBottom: 4,
                }}
              >
                <div
                  style={{
                    fontWeight: 800,
                    color: 'var(--verde)',
                    marginBottom: 4,
                  }}
                >
                  🔄 Suscripción flexible
                </div>
                <div
                  style={{
                    fontSize: 13,
                  }}
                >
                  No tienes clase fija — reserva cada semana desde la pestaña "Recuperaciones",
                  donde también verás tu calendario de reservas.
                </div>
              </div>
            ) : (
              <div
                style={{
                  background: '#FFF3D6',
                  border: '2px solid var(--mostaza)',
                  borderRadius: 10,
                  padding: 14,
                  marginBottom: 4,
                }}
              >
                <div
                  style={{
                    fontWeight: 800,
                    color: '#6a4b00',
                    marginBottom: 4,
                  }}
                >
                  ⚠️ Tu inscripción no está completa todavía
                </div>
                <div
                  style={{
                    fontSize: 13,
                    color: '#6a4b00',
                  }}
                >
                  Todavía no has elegido ninguna clase — tu plaza no queda reservada hasta que lo
                  hagas. Elige tu clase aquí abajo para terminar tu inscripción.
                </div>
              </div>
            )}
            {extraGroups.map((g, i) => (
              <div key={g.id}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: 6,
                  }}
                >
                  <p
                    style={{
                      margin: 0,
                    }}
                  >
                    {group ? 'Además' : 'Tu clase'}: <b>{g.name}</b> — {DNF[g.day - 1]}{' '}
                    {g.time_start}-{g.time_end} con{' '}
                    <b
                      style={{
                        color: classColor(g.name),
                      }}
                    >
                      {g.teacher}
                    </b>
                  </p>
                  <button
                    className="btn-ghost"
                    style={{
                      padding: '4px 10px',
                      fontSize: 12,
                    }}
                    onClick={() => removeClass(extraGroupIds[i], g.name)}
                  >
                    Quitar
                  </button>
                </div>
                {(g.current_count || 0) <= 2 && (
                  <div style={{ fontSize: 12, color: '#6a4b00', marginTop: 2 }}>
                    ⚠️ Pocos alumnos apuntados ({g.current_count || 0}/{capOf(g)}) — podría no
                    llegar a salir.
                  </div>
                )}
              </div>
            ))}
            {1 + extraGroups.length >= 2 && (
              <div
                className="badge badge-ok"
                style={{
                  marginTop: 8,
                }}
              >
                5% de descuento aplicado por estar en {1 + extraGroups.length} clases
              </div>
            )}
            {profile.enrollment_fee > 0 && !profile.enrollment_fee_paid && (
              <div
                className="badge badge-warn"
                style={{
                  marginTop: 8,
                }}
              >
                Matrícula pendiente: {profile.enrollment_fee}€
              </div>
            )}
            {profile.enrollment_mode !== 'flex' &&
              (!addingClass ? (
                <button
                  className={myGroupIds.length === 0 ? 'btn-primary' : 'btn-ghost'}
                  style={{
                    marginTop: 10,
                  }}
                  onClick={() => setAddingClass(true)}
                >
                  {myGroupIds.length === 0 ? '🎨 Elegir mi clase' : '+ Añadir otra clase'}
                </button>
              ) : (
                <div
                  style={{
                    marginTop: 10,
                    background: 'var(--fondo)',
                    border: '2px solid var(--azul-claro)',
                    borderRadius: 12,
                    padding: 12,
                  }}
                >
                  <div
                    style={{
                      fontWeight: 700,
                      color: 'var(--azul-oscuro)',
                      marginBottom: 8,
                    }}
                  >
                    {myGroupIds.length === 0
                      ? '📅 Elige la clase en la que quieres inscribirte'
                      : '📅 Estás ampliando tus clases — selecciona en qué grupo quieres apuntarte'}
                  </div>
                  <WeeklyTimetable
                    groups={allGroups.filter((g) => !myGroupIds.includes(g.id))}
                    profiles={[]}
                    onSelect={setNewGroupChoice}
                    selectedId={newGroupChoice?.id}
                  />
                  {newGroupChoice && (
                    <div
                      className="ok"
                      style={{
                        marginTop: 6,
                      }}
                    >
                      Has elegido: {newGroupChoice.name} · {DNF[newGroupChoice.day - 1]}{' '}
                      {newGroupChoice.time_start}-{newGroupChoice.time_end}
                    </div>
                  )}
                  {addMsg && <p className="ok">{addMsg}</p>}
                  <div
                    className="row"
                    style={{
                      marginTop: 10,
                    }}
                  >
                    {myGroupIds.length > 0 && (
                      <button
                        className="btn-ghost"
                        onClick={() => {
                          setAddingClass(false);
                          setNewGroupChoice(null);
                          setAddMsg('');
                        }}
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      className="btn-primary"
                      disabled={!newGroupChoice || confirmingAddClass}
                      onClick={confirmAddClass}
                    >
                      {confirmingAddClass ? 'Inscribiendo…' : 'Inscribirme'}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}
        {tab === 'clase' && (
          <FamilyManagementView
            profile={profile}
            allGroups={allGroups}
            myGroupIds={myGroupIds}
            familyMembers={familyMembers}
            reloadFamily={loadFamily}
          />
        )}
        {tab === 'clase' && myGroupIds.length > 0 && (
          <MySessionsPanel
            profile={profile}
            groups={[group, ...extraGroups].filter(Boolean)}
            allGroups={allGroups}
          />
        )}
        {tab === 'clase' && (myGroupIds.length > 0 || profile.enrollment_mode === 'flex') && (
          <WithdrawFromAcademyView profile={profile} group={group} />
        )}
        {tab === 'recuperar' && (
          <React.Fragment>
            <BuyBonoView
              profile={profile}
              group={group}
              onRemoveFixedClass={() => removeAnyClass(group?.id, group?.name, true)}
            />
            <FlexBookingPanel profile={profile} groups={allGroups} />
            {myGroupIds.length > 0 && (
              <RecoveryBookingPanel profile={profile} groups={allGroups} myGroupIds={myGroupIds} />
            )}
          </React.Fragment>
        )}
        {tab === 'avisos' && myGroupIds.length > 0 && (
          <ClassNotesForStudent groupIds={myGroupIds} allGroups={allGroups} />
        )}
        {tab === 'misdatos' && <MyContactDataView profile={profile} />}
        {tab === 'talleres' && <StudentWorkshopsView profile={profile} />}
        {tab === 'tienda' && (
          <MaterialsShopStudentView
            profile={profile}
            myClassNames={[group, ...extraGroups].filter(Boolean).map((g) => g.name)}
          />
        )}
        {tab === 'condiciones' && <HelpGuide role="student" />}
        {tab === 'condiciones' && <ConditionsAndPricingView groups={allGroups} />}
        {tab === 'pagos' && (
          <React.Fragment>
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
                ¿Cómo prefieres pagar?
              </h3>
              <select value={planType} onChange={(e) => changePlanType(e.target.value)}>
                <option value="monthly">Mensual</option>
                <option value="quarterly">Trimestral (5% de descuento)</option>
                <option value="annual">Curso completo (7% de descuento)</option>
              </select>
              {planMsg && (
                <p
                  style={{
                    fontSize: 13,
                    marginTop: 6,
                  }}
                >
                  {planMsg}
                </p>
              )}
            </div>
            {allPaidUp && (
              <div
                className="card"
                style={{
                  marginBottom: 14,
                  borderLeft: '4px solid var(--verde)',
                  background: '#E4F7EC',
                }}
              >
                <h3 style={{ marginTop: 0 }}>✅ Curso completo pagado</h3>
                <p style={{ fontSize: 13, margin: 0 }}>
                  No tienes ningún pago pendiente por ahora. En verano, cuando se prepare el curso
                  siguiente, aquí aparecerá tu próxima cuota.
                </p>
              </div>
            )}
            {!allPaidUp && (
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
                  Pago de {MN[duePaymentMonth]}{' '}
                  {todayISO < COURSE_START ? '(para formalizar tu inscripción)' : ''}
                </h3>
                {todayISO < COURSE_START && (
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--gris)',
                      marginTop: -6,
                    }}
                  >
                    Ahora mismo esto es una preinscripción — para confirmar tu plaza del nuevo
                    curso, hay que abonar la cuota de {MN[duePaymentMonth]}.
                  </p>
                )}
                {thisMonthPayment?.status === 'validated' && (
                  <div
                    style={{
                      background: '#E4F7EC',
                      border: '2px solid var(--verde)',
                      borderRadius: 10,
                      padding: 12,
                      marginBottom: 10,
                    }}
                  >
                    ✅ <b>Se ha abonado la cuota de {MN[duePaymentMonth]}.</b> ¡Gracias!
                  </div>
                )}
                {thisMonthPayment?.status === 'validated' ? (
                  <span className="badge badge-ok">✓ Validado</span>
                ) : thisMonthPayment?.status === 'uploaded' ? (
                  <span className="badge badge-warn">
                    Justificante subido, pendiente de validar
                  </span>
                ) : thisMonthPayment?.status === 'whatsapp' ? (
                  <span className="badge badge-warn">
                    📱 Avisado por WhatsApp, pendiente de validar
                  </span>
                ) : thisMonthPayment?.status === 'cash_reported' ? (
                  <span className="badge badge-warn">
                    💶 Tu profesora ha avisado de tu pago en efectivo, pendiente de validar
                  </span>
                ) : (
                  <span className="badge badge-bad">Pendiente</span>
                )}
                <p
                  style={{
                    fontSize: 14,
                    marginTop: 10,
                  }}
                >
                  Cuota
                  {familyMembers.length > 0
                    ? ` (incluye a ${familyMembers.map((f) => f.display_name.split(' ')[0]).join(', ')})`
                    : ''}
                  {hasDiscount ? ' — con 5% dto. por varias clases' : ''}
                  {planType !== 'monthly'
                    ? ` — plan ${planType === 'quarterly' ? 'trimestral' : 'curso completo'}, cubre ${planMonths} meses`
                    : ''}
                  {pendingEnrollmentFee > 0
                    ? ` — incluye ${pendingEnrollmentFee}€ de matrícula`
                    : ''}
                  : <b>{totalFee}€</b>. Transferencia al IBAN: <b>{IBAN}</b> (titular: Laura Sanz).
                </p>
                <p
                  style={{
                    fontSize: 13,
                    color: 'var(--rojo)',
                    marginTop: -4,
                  }}
                >
                  ⚠️ Importante: en el <b>concepto</b> de la transferencia pon el{' '}
                  <b>nombre y apellidos completos</b> del alumno/a (<b>{profile.display_name}</b>),
                  para poder diferenciarte de otras personas con el mismo nombre.
                </p>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onClick={() => {
                    try {
                      sessionStorage.setItem('canvas_uploading_hint', '1');
                    } catch (e) {}
                  }}
                  onChange={(e) => {
                    try {
                      sessionStorage.removeItem('canvas_uploading_hint');
                    } catch (e) {}
                    setFile(e.target.files[0]);
                  }}
                />
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--gris)',
                    marginTop: 8,
                    background: 'var(--fondo)',
                    borderRadius: 10,
                    padding: 10,
                  }}
                >
                  <b>¿No te deja subir el justificante?</b> Prueba esto, en este orden:
                  <ol
                    style={{
                      margin: '6px 0 0 18px',
                      padding: 0,
                    }}
                  >
                    <li>
                      Elige una foto ya guardada en tu galería (no la hagas con la cámara en el
                      momento — consume más memoria y es lo que más falla)
                    </li>
                    <li>Cierra otras pestañas o apps del móvil antes de intentarlo</li>
                    <li>
                      Si se recarga la página, no pasa nada: vuelve a esta pestaña de "Pagos" e
                      inténtalo de nuevo (normalmente funciona a la segunda)
                    </li>
                    <li>
                      Si tienes un ordenador a mano, súbelo desde ahí — casi nunca da problemas
                    </li>
                    <li>
                      Si nada de esto funciona, usa el botón "Enviarlo por WhatsApp" de aquí abajo
                    </li>
                  </ol>
                </div>
                <div className="row" style={{ marginTop: 8, gap: 8 }}>
                  <button className="btn-primary" onClick={upload} disabled={uploading}>
                    {uploading ? 'Subiendo…' : 'Subir justificante'}
                  </button>
                  <button className="btn-secondary" onClick={sendViaWhatsApp}>
                    📱 Enviarlo por WhatsApp
                  </button>
                </div>
                {msg && (
                  <p
                    style={{
                      fontSize: 13,
                      marginTop: 6,
                    }}
                  >
                    {msg}
                  </p>
                )}
              </div>
            )}
            <div className="card">
              <h3
                style={{
                  marginTop: 0,
                }}
              >
                Progreso del curso (sept-jun)
              </h3>
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  fontSize: 11,
                  marginBottom: 10,
                }}
              >
                <span>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 12,
                      height: 12,
                      background: 'var(--verde)',
                      borderRadius: 3,
                      marginRight: 3,
                      verticalAlign: 'middle',
                    }}
                  />
                  Pagado
                </span>
                <span>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 12,
                      height: 12,
                      background: 'var(--rojo)',
                      borderRadius: 3,
                      marginRight: 3,
                      verticalAlign: 'middle',
                    }}
                  />
                  Falta
                </span>
                <span>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 12,
                      height: 12,
                      background: 'var(--mostaza)',
                      borderRadius: 3,
                      marginRight: 3,
                      verticalAlign: 'middle',
                    }}
                  />
                  Aún no toca
                </span>
              </div>
              <div
                style={{
                  marginBottom: familyMembers.length > 0 ? 12 : 0,
                }}
              >
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    marginBottom: 4,
                  }}
                >
                  {profile.display_name.split(' ')[0]} (tú)
                </div>
                <PaymentProgressCalendar
                  payments={payments}
                  enrollStartYear={profile.enrollment_start_year}
                  enrollStartMonth={profile.enrollment_start_month}
                />
              </div>
              {familyMembers.map((fm) => (
                <div
                  key={fm.id}
                  style={{
                    marginBottom: 8,
                  }}
                >
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      marginBottom: 4,
                    }}
                  >
                    {fm.display_name}
                  </div>
                  <PaymentProgressCalendar
                    payments={payments}
                    enrollStartYear={profile.enrollment_start_year}
                    enrollStartMonth={profile.enrollment_start_month}
                  />
                </div>
              ))}
              <p
                style={{
                  fontSize: 11,
                  color: 'var(--gris)',
                  marginTop: 8,
                }}
              >
                Como pagáis juntos en un único justificante, el calendario es el mismo para toda la
                familia.
              </p>
            </div>
            <div className="card">
              <h3
                style={{
                  marginTop: 0,
                }}
              >
                Histórico de pagos
              </h3>
              <table style={{ minWidth: 0 }}>
                <thead>
                  <tr>
                    <th>Mes</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>
                        {MN[p.month]} {p.year}
                      </td>
                      <td>
                        {p.status === 'validated' ? (
                          <span className="badge badge-ok">Validado</span>
                        ) : p.status === 'uploaded' ? (
                          <span className="badge badge-warn">Subido</span>
                        ) : (
                          <span className="badge badge-bad">Pendiente</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {payments.length === 0 && <div className="empty">Aún no hay pagos registrados.</div>}
            </div>
          </React.Fragment>
        )}
        <BottomNav
          items={studentBottomItems}
          active={
            ['misdatos', 'tienda', 'condiciones', 'reto', 'talleres'].includes(tab) ? 'mas' : tab
          }
          onSelect={handleBottomSelect}
        />
      </div>
    </div>
  );
}
