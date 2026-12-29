import { useMemo } from 'react';
import { sbUpdateChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { computeAttendanceStats } from '../../../domain/attendance';
import { monthsCoveredFrom } from '../../../domain/course';
import { CM, CY, MN, ageFromBirthdate, isBirthday, todayISO } from '../../../domain/dates';
import { withdrawalIsCurrent } from '../../../domain/fees';
import { computeFinanceByMonth } from '../../../domain/finance';
import { capOf, effectiveRoster } from '../../../domain/groups';
import { roundMoney } from '../../../domain/money';
import { COURSE_START, COURSE_START_YEAR } from '../../../domain/settings';
import { DashSections } from '../../../shared/DashSections';
import { CalendarInfoBanner } from '../../alumno/CalendarInfoBanner';
import { EnrollmentChart } from '../alumnado/EnrollmentChart';
import { AttendanceKPI } from './AttendanceKPI';
import { BalanceExplainer } from './BalanceExplainer';
import { CashBoxWidget } from './CashBoxWidget';
import { HomeAlerts } from './HomeAlerts';
import { IncomeExpenseChart } from './IncomeExpenseChart';
import { SinceLastVisitPanel } from './SinceLastVisitPanel';
import { TeamActivityFeed } from './TeamActivityFeed';

export function CEODashboard({
  groups,
  profiles,
  payments,
  expenses,
  extraEnrollments,
  familyMembers,
  withdrawals,
  allWithdrawals,
  cancelledSessions,
  profile,
  recurringExpenses,
  rates,
  tiers,
  flexPasses,
  workshopRegs,
  workshops,
  birthdayWorkshops,
  payAdjustments,
  cashLedger,
  attendance,
  overrides,
  pendingVouchers,
  reload,
}) {
  async function processWithdrawal(w) {
    if (
      !window.confirm(
        '¿Confirmas que ya has procesado esta baja (quitado de su clase a partir del mes efectivo)? Esto solo marca el aviso como leído, no quita a nadie de su clase automáticamente — eso se hace desde Alumnos → Editar → Quitar de sus clases.',
      )
    )
      return;
    if (
      !(await sbUpdateChecked(
        sb
          .from('withdrawal_requests')
          .update({
            status: 'processed',
          })
          .eq('id', w.id),
        'marcar la baja como procesada',
      ))
    )
      return;
    reload();
  }
  const students = profiles.filter((p) => p.role === 'student');
  const enrolledStudents = students.filter((s) => s.group_id || s.enrollment_mode === 'flex');
  const incompleteCount = students.length - enrolledStudents.length;
  const flexStudentsCount = students.filter(
    (s) => !s.group_id && s.enrollment_mode === 'flex',
  ).length;
  const totalStudents =
    groups.reduce(
      (s, g) => s + effectiveRoster(g, profiles, extraEnrollments, familyMembers).length,
      0,
    ) + flexStudentsCount;
  const occupancy = groups.length
    ? Math.round(
        (100 *
          groups.reduce(
            (s, g) =>
              s +
              Math.min(
                effectiveRoster(g, profiles, extraEnrollments, familyMembers).length,
                capOf(g),
              ),
            0,
          )) /
          groups.reduce((s, g) => s + capOf(g), 0),
      )
    : 0;
  const duePaymentYear = todayISO < COURSE_START ? COURSE_START_YEAR : CY;
  const duePaymentMonth = todayISO < COURSE_START ? parseInt(COURSE_START.slice(5, 7)) : CM;
  // --- UNA sola definición de "quién está activo" y "quién debe pagar", compartida por las tarjetas y por el gráfico ---
  const currentKey = CY * 12 + CM;
  const dueKey = duePaymentYear * 12 + duePaymentMonth;
  const leaveKeyByStudent = {};
  (allWithdrawals || [])
    .filter((w) =>
      withdrawalIsCurrent(
        w,
        students.find((x) => x.id === w.student_id),
      ),
    )
    .forEach((w) => {
      const k = w.effective_year * 12 + w.effective_month;
      if (leaveKeyByStudent[w.student_id] == null || k < leaveKeyByStudent[w.student_id])
        leaveKeyByStudent[w.student_id] = k;
    });
  function accountStartKey(s) {
    let k = 0;
    if (s.enrollment_start_year && s.enrollment_start_month)
      k = s.enrollment_start_year * 12 + s.enrollment_start_month;
    const g = groups.find((gg) => gg.id === s.group_id);
    if (g && g.start_date) {
      const gk = parseInt(g.start_date.slice(0, 4)) * 12 + parseInt(g.start_date.slice(5, 7));
      if (gk > k) k = gk;
    }
    return k;
  }
  // Deben pagar este mes: ya han empezado y no tienen una baja efectiva ya en marcha
  const owingNow = enrolledStudents.filter(
    (s) =>
      accountStartKey(s) <= dueKey &&
      !(leaveKeyByStudent[s.id] != null && leaveKeyByStudent[s.id] <= dueKey),
  );
  const hasPaymentWith = (s, test) =>
    payments.some(
      (p) =>
        p.student_id === s.id &&
        p.year === duePaymentYear &&
        p.month === duePaymentMonth &&
        test(p),
    );
  const pendingCount = owingNow.filter(
    (s) => !hasPaymentWith(s, (p) => p.status !== 'pending'),
  ).length;
  const validatedCount = owingNow.filter((s) =>
    hasPaymentWith(s, (p) => p.status === 'validated'),
  ).length;
  const awaitingValidationCount = owingNow.length - pendingCount - validatedCount;
  const notStartedCount = enrolledStudents.filter((s) => accountStartKey(s) > dueKey).length;
  const birthdaysToday = students.filter((p) => isBirthday(p.birthdate));
  const lowOccupancy = groups.filter(
    (g) => effectiveRoster(g, profiles, extraEnrollments, familyMembers).length < 3,
  );
  const totalUsers = profiles.length;
  const familyCount = (familyMembers || []).length;
  // Personas con clase ahora mismo (cuentas + familiares)
  const enrolledPeople = [
    ...enrolledStudents.map((s) => ({
      created_at: s.created_at,
      leaveKey: leaveKeyByStudent[s.id] ?? null,
    })),
    ...(familyMembers || []).map((f) => ({
      created_at: f.created_at,
      leaveKey: leaveKeyByStudent[f.parent_id] ?? null,
    })),
  ];
  // Historial: además, quienes se dieron de baja y ya no tienen clase. Así una baja NO desaparece del gráfico
  // cuando la quitas de su clase (trazabilidad), y el registro de bajas es la única fuente de las barras rojas.
  const removedWithdrawn = students
    .filter((s) => !(s.group_id || s.enrollment_mode === 'flex') && leaveKeyByStudent[s.id] != null)
    .map((s) => ({ created_at: s.created_at, leaveKey: leaveKeyByStudent[s.id] }));
  const activePeople = [...enrolledPeople, ...removedWithdrawn];
  const personCreatedKey = (p) => {
    if (!p.created_at) return 0;
    const d = new Date(p.created_at);
    return d.getFullYear() * 12 + d.getMonth() + 1;
  };
  const activeAtKey = (key) =>
    activePeople.filter(
      (p) => personCreatedKey(p) <= key && (p.leaveKey == null || key < p.leaveKey),
    ).length;
  const activeStudentsCount = activeAtKey(currentKey);
  const leftAlreadyCount = enrolledPeople.filter(
    (p) => p.leaveKey != null && p.leaveKey <= currentKey,
  ).length;
  const paidThisMonthCount = validatedCount;
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const newLast30Days = enrolledStudents.filter(
    (s) => s.created_at && new Date(s.created_at) >= thirtyDaysAgo,
  ).length;
  const FISCAL_MONTHS = monthsCoveredFrom(COURSE_START_YEAR, 8, 12);
  const fiscalLabel = `${MN[FISCAL_MONTHS[0].month]} ${FISCAL_MONTHS[0].year} – ${MN[FISCAL_MONTHS[11].month]} ${FISCAL_MONTHS[11].year}`;
  // --- Toda la contabilidad sale de UNA sola función (computeFinanceByMonth), la misma para gráfico, tarjetas y desglose ---
  const fin = useMemo(
    () =>
      computeFinanceByMonth({
        months: FISCAL_MONTHS,
        currentKey,
        todayISO,
        groups,
        profiles,
        payments,
        expenses,
        recurringExpenses,
        flexPasses,
        workshops,
        workshopRegs,
        birthdayWorkshops,
        payAdjustments,
        cashLedger,
        attendance,
        overrides,
        cancelledSessions,
        rates,
        tiers,
        extraEnrollments,
        familyMembers,
        allWithdrawals,
      }),
    [
      groups,
      profiles,
      payments,
      expenses,
      recurringExpenses,
      flexPasses,
      workshops,
      workshopRegs,
      birthdayWorkshops,
      payAdjustments,
      cashLedger,
      attendance,
      overrides,
      cancelledSessions,
      rates,
      tiers,
      extraEnrollments,
      familyMembers,
      allWithdrawals,
      currentKey,
    ],
  );
  const validated = fin.totals.ytdIncome;
  const balance = fin.totals.ytdBalance;
  const curRow = fin.rows.find((r) => r.key === currentKey);
  const monthExpenses = curRow ? curRow.expenseConf + curRow.expensePrev : 0;
  const balanceFullYearEstimate = fin.totals.forecastBalance;
  const avgRevenuePerStudent =
    activeStudentsCount > 0 ? Math.round((validated / activeStudentsCount) * 100) / 100 : 0;
  const STUDENT_CHART_MONTHS = monthsCoveredFrom(COURSE_START_YEAR, 8, 11);
  const enrollmentChartData = STUDENT_CHART_MONTHS.map((m) => {
    const key = m.year * 12 + m.month;
    return {
      label: MN[m.month].slice(0, 3),
      nuevos: activePeople.filter((p) => personCreatedKey(p) === key).length,
      bajas: activePeople.filter((p) => p.leaveKey === key).length,
      activos: activeAtKey(key),
      future: key > currentKey,
    };
  });
  const futureMonthsCount = fin.rows.filter((r) => r.key >= currentKey).length;
  const estimateBreakdown = {
    months: futureMonthsCount,
    income: Math.round(fin.totals.futureIncome),
    expense: Math.round(fin.totals.futureExpense),
    fixed: Math.round(
      fin.rows.filter((r) => r.key >= currentKey).reduce((t, r) => t + r.expP.fijos, 0),
    ),
    others: Math.round(
      fin.rows.filter((r) => r.key >= currentKey).reduce((t, r) => t + r.expP.otros, 0),
    ),
    teachers: Math.round(
      fin.rows.filter((r) => r.key >= currentKey).reduce((t, r) => t + r.expP.profesoras, 0),
    ),
    workshops: Math.round(
      fin.rows
        .filter((r) => r.key >= currentKey)
        .reduce((t, r) => t + r.expP.talleresProf + r.expP.talleresMat + r.expP.cumplesProf, 0),
    ),
  };
  const incomeBySource = {
    clases: fin.bySource.cuotas,
    matricula: fin.bySource.matricula,
    bonos: fin.bySource.bonos,
    talleres: fin.bySource.talleres,
    cumples: fin.bySource.cumples,
  };
  return (
    <div>
      <HomeAlerts
        pendingVouchers={pendingVouchers}
        workshopRegs={workshopRegs}
        workshops={workshops}
      />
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
      <DashSections
        sections={[
          {
            key: 'novedades',
            icon: '🆕',
            title: 'Novedades',
            summary: 'desde tu última visita',
            content: [
              <TeamActivityFeed />,
              <SinceLastVisitPanel
                profile={profile}
                students={students}
                payments={payments}
                withdrawals={withdrawals}
              />,
              <CalendarInfoBanner />,
            ],
          },
          {
            key: 'alertas',
            icon: '🚨',
            title: 'Alertas y bajas',
            badge: (withdrawals ? withdrawals.length : 0) + (pendingCount || 0),
            summary:
              ((withdrawals ? withdrawals.length : 0) > 0
                ? withdrawals.length +
                  ' baja' +
                  (withdrawals.length !== 1 ? 's' : '') +
                  ' solicitada' +
                  (withdrawals.length !== 1 ? 's' : '')
                : '') +
              (withdrawals && withdrawals.length > 0 && pendingCount > 0 ? ' · ' : '') +
              (pendingCount > 0 ? pendingCount + ' sin pago' : ''),
            openByDefault: (withdrawals ? withdrawals.length : 0) > 0,
            content: [
              withdrawals && withdrawals.length > 0 && (
                <div
                  className="card"
                  style={{
                    marginTop: 14,
                    borderLeft: '4px solid var(--rojo)',
                  }}
                >
                  <h3
                    style={{
                      marginTop: 0,
                    }}
                  >
                    🔔 Bajas solicitadas ({withdrawals.length})
                  </h3>
                  {withdrawals.map((w) => {
                    const s = profiles.find((p) => p.id === w.student_id);
                    return (
                      <div
                        key={w.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '8px 0',
                          borderBottom: '1px solid #EEF2F8',
                        }}
                      >
                        <div
                          style={{
                            fontSize: 13,
                          }}
                        >
                          <b>{s?.display_name || 'Alumno/a'}</b>
                          {s?.enrollment_mode === 'flex' && !s?.group_id
                            ? ' (suscripción flexible)'
                            : ''}{' '}
                          — efectiva desde {MN[w.effective_month]} {w.effective_year}
                          {w.teacher_name && ` · profesora: ${w.teacher_name}`}
                        </div>
                        <button
                          className="btn-ghost"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => processWithdrawal(w)}
                        >
                          Marcar gestionada
                        </button>
                      </div>
                    );
                  })}
                </div>
              ),
              <div
                className="card"
                style={{
                  marginTop: 14,
                }}
              >
                <h3
                  style={{
                    marginTop: 0,
                  }}
                >
                  Alertas
                </h3>
                {pendingCount > 0 && (
                  <div
                    className="badge badge-warn"
                    style={{
                      marginRight: 8,
                      marginBottom: 6,
                    }}
                  >
                    {pendingCount} alumnos matriculados sin pago de {MN[duePaymentMonth]}
                  </div>
                )}
                {incompleteCount > 0 && (
                  <div
                    className="badge badge-bad"
                    style={{
                      marginRight: 8,
                      marginBottom: 6,
                    }}
                  >
                    {incompleteCount} inscripciones sin completar (no han elegido clase)
                  </div>
                )}
                {lowOccupancy.length > 0 && (
                  <div
                    className="badge badge-bad"
                    style={{
                      marginBottom: 6,
                    }}
                  >
                    {lowOccupancy.length} clases con baja ocupación
                  </div>
                )}
                {pendingCount === 0 && incompleteCount === 0 && lowOccupancy.length === 0 && (
                  <div
                    style={{
                      color: 'var(--verde)',
                    }}
                  >
                    Todo en orden ✓
                  </div>
                )}
              </div>,
            ],
          },
          {
            key: 'operativos',
            icon: '📋',
            title: 'KPIs operativos',
            summary: totalStudents + ' plazas · ' + occupancy + '% ocupación',
            content: [
              <div
                className="row"
                style={{
                  marginBottom: 14,
                }}
              >
                <div className="col card">
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                    }}
                  >
                    {totalStudents}
                  </div>
                  <div
                    style={{
                      color: 'var(--gris)',
                      fontSize: 12,
                    }}
                  >
                    Plazas ocupadas (quien va a 2 clases ocupa 2)
                  </div>
                </div>
                <div className="col card">
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: 'var(--azul-oscuro)',
                    }}
                  >
                    {activeStudentsCount}
                  </div>
                  <div
                    style={{
                      color: 'var(--gris)',
                      fontSize: 12,
                    }}
                  >
                    Alumnos activos (cuentas + familiares)
                  </div>
                  <div style={{ color: 'var(--gris)', fontSize: 11, marginTop: 2 }}>
                    {enrolledStudents.length} cuentas + {familyCount} familiares con clase
                    {leftAlreadyCount > 0
                      ? ` · ${leftAlreadyCount} ya de baja pero aún con clase`
                      : ''}
                  </div>
                </div>
                <div className="col card">
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                    }}
                  >
                    {occupancy}%
                  </div>
                  <div
                    style={{
                      color: 'var(--gris)',
                      fontSize: 12,
                    }}
                  >
                    Ocupación
                  </div>
                </div>
                <div className="col card">
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: 'var(--mostaza)',
                    }}
                  >
                    {newLast30Days}
                  </div>
                  <div
                    style={{
                      color: 'var(--gris)',
                      fontSize: 12,
                    }}
                  >
                    Altas (últimos 30 días)
                  </div>
                </div>
                <div className="col card">
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: 'var(--verde)',
                    }}
                  >
                    {paidThisMonthCount}/{owingNow.length}
                  </div>
                  <div
                    style={{
                      color: 'var(--gris)',
                      fontSize: 12,
                    }}
                  >
                    Con pago validado en {MN[duePaymentMonth]} (cuentas que ya deben pagar)
                  </div>
                  {(awaitingValidationCount > 0 || notStartedCount > 0) && (
                    <div style={{ color: 'var(--gris)', fontSize: 11, marginTop: 2 }}>
                      {awaitingValidationCount > 0 ? `+${awaitingValidationCount} por validar` : ''}
                      {awaitingValidationCount > 0 && notStartedCount > 0 ? ' · ' : ''}
                      {notStartedCount > 0 ? `${notStartedCount} empiezan más adelante` : ''}
                    </div>
                  )}
                </div>
              </div>,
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
                  📈 Alumnos activos (con familiares), altas y bajas (curso completo: agosto-junio)
                </h3>
                <EnrollmentChart data={enrollmentChartData} />
              </div>,
            ],
          },
          {
            key: 'listas',
            icon: '✅',
            title: 'Listas pasadas por profesora',
            summary: (() => {
              const b = computeAttendanceStats(
                groups,
                overrides,
                cancelledSessions,
                attendance,
                30,
              );
              const v = Object.values<any>(b).reduce(
                (t, x) => ({ d: t.d + x.done, t: t.t + x.total }),
                {
                  d: 0,
                  t: 0,
                },
              );
              return v.t ? Math.round((100 * v.d) / v.t) + '% en los últimos 30 días' : 'sin datos';
            })(),
            content: [
              <AttendanceKPI
                groups={groups}
                overrides={overrides}
                cancelledSessions={cancelledSessions}
                attendance={attendance}
              />,
            ],
          },
          {
            key: 'balance',
            icon: '💶',
            title: 'Balance económico',
            summary:
              'Real ' +
              roundMoney(balance) +
              '€ · Previsto ' +
              roundMoney(balanceFullYearEstimate) +
              '€',
            content: [
              <p
                style={{
                  fontSize: 12,
                  color: 'var(--gris)',
                  marginTop: -4,
                  marginBottom: 8,
                }}
              >
                Año de negocio considerado: <b>{fiscalLabel}</b> (de agosto a julio, para no perder
                ningún mes). El "balance real" solo cuenta lo ya validado; el "balance previsto"
                añade la estimación de los meses que faltan (alumnado activo hoy y gastos
                recurrentes + profesoras).
              </p>,
              <div
                className="row"
                style={{
                  marginBottom: 8,
                }}
              >
                <div className="col card">
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: 'var(--verde)',
                    }}
                  >
                    {roundMoney(validated)}€
                  </div>
                  <div
                    style={{
                      color: 'var(--gris)',
                      fontSize: 12,
                    }}
                  >
                    Ingresos confirmados hasta hoy ({fiscalLabel})
                  </div>
                </div>
                <div className="col card">
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: 'var(--rojo)',
                    }}
                  >
                    {roundMoney(monthExpenses)}€
                  </div>
                  <div
                    style={{
                      color: 'var(--gris)',
                      fontSize: 12,
                    }}
                  >
                    Gastos de {MN[CM]} (mes en curso: apuntados + profesoras + previstos)
                  </div>
                </div>
                <div className="col card">
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: balance >= 0 ? 'var(--verde)' : 'var(--rojo)',
                    }}
                  >
                    {roundMoney(balance)}€
                  </div>
                  <div
                    style={{
                      color: 'var(--gris)',
                      fontSize: 12,
                    }}
                  >
                    Balance confirmado (ingresos validados − gastos y pago a profesoras, hasta hoy)
                  </div>
                </div>
                <div className="col card">
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: balanceFullYearEstimate >= 0 ? 'var(--verde)' : 'var(--rojo)',
                    }}
                  >
                    {roundMoney(balanceFullYearEstimate)}€
                  </div>
                  <div
                    style={{
                      color: 'var(--gris)',
                      fontSize: 12,
                    }}
                  >
                    Balance previsto ({fiscalLabel} completo)
                  </div>
                </div>
                <div className="col card">
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 800,
                      color: 'var(--azul-oscuro)',
                    }}
                  >
                    {roundMoney(avgRevenuePerStudent)}€
                  </div>
                  <div
                    style={{
                      color: 'var(--gris)',
                      fontSize: 12,
                    }}
                  >
                    Ingreso medio / alumno
                  </div>
                </div>
              </div>,
              <BalanceExplainer />,
              <div className="card" style={{ marginBottom: 14 }}>
                <h4 style={{ marginTop: 0 }}>
                  Desglose de lo previsto (mes en curso + {estimateBreakdown.months - 1} meses
                  futuros)
                </h4>
                <div style={{ fontSize: 13, lineHeight: 1.8 }}>
                  <div>
                    ➕ Ingresos previstos o pendientes de validar (cuotas del alumnado activo sin
                    pago aún, talleres y cumpleaños pendientes):{' '}
                    <b style={{ color: 'var(--verde)' }}>{estimateBreakdown.income}€</b>
                  </div>
                  <div>
                    ➖ Gastos fijos que has definido (alquiler, autónomos…):{' '}
                    <b style={{ color: 'var(--rojo)' }}>{estimateBreakdown.fixed}€</b>
                  </div>
                  <div>
                    ➖ Otros gastos variables (media de los meses cerrados: {fin.totals.otrosAvg}
                    €/mes): <b style={{ color: 'var(--rojo)' }}>{estimateBreakdown.others}€</b>
                  </div>
                  <div>
                    ➖ Profesoras de clases semanales:{' '}
                    <b style={{ color: 'var(--rojo)' }}>{estimateBreakdown.teachers}€</b>
                  </div>
                  <div>
                    ➖ Talleres y cumpleaños (profesoras y materiales):{' '}
                    <b style={{ color: 'var(--rojo)' }}>{estimateBreakdown.workshops}€</b>
                  </div>
                  <div style={{ marginTop: 6, borderTop: '1px solid #EEF2F8', paddingTop: 6 }}>
                    = Balance previsto de esos meses:{' '}
                    <b
                      style={{
                        color:
                          estimateBreakdown.income - estimateBreakdown.expense >= 0
                            ? 'var(--verde)'
                            : 'var(--rojo)',
                      }}
                    >
                      {estimateBreakdown.income - estimateBreakdown.expense}€
                    </b>
                  </div>
                </div>
              </div>,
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
                  Ingresos confirmados por origen, hasta hoy ({fiscalLabel})
                </h4>
                <div className="row">
                  <div className="col">
                    <div
                      style={{
                        fontSize: 18,
                        fontWeight: 800,
                        color: 'var(--azul-oscuro)',
                      }}
                    >
                      {incomeBySource.clases}€
                    </div>
                    <div
                      style={{
                        color: 'var(--gris)',
                        fontSize: 12,
                      }}
                    >
                      Clases (cuotas)
                    </div>
                  </div>
                  <div className="col">
                    <div
                      style={{
                        fontSize: 18,
                        fontWeight: 800,
                        color: 'var(--mostaza)',
                      }}
                    >
                      {incomeBySource.bonos}€
                    </div>
                    <div
                      style={{
                        color: 'var(--gris)',
                        fontSize: 12,
                      }}
                    >
                      Bonos de clases
                    </div>
                  </div>
                  <div className="col">
                    <div
                      style={{
                        fontSize: 18,
                        fontWeight: 800,
                        color: '#B85C00',
                      }}
                    >
                      {incomeBySource.matricula}€
                    </div>
                    <div
                      style={{
                        color: 'var(--gris)',
                        fontSize: 12,
                      }}
                    >
                      Matrículas
                    </div>
                  </div>
                  <div className="col">
                    <div
                      style={{
                        fontSize: 18,
                        fontWeight: 800,
                        color: 'var(--verde)',
                      }}
                    >
                      {incomeBySource.talleres}€
                    </div>
                    <div
                      style={{
                        color: 'var(--gris)',
                        fontSize: 12,
                      }}
                    >
                      Talleres
                    </div>
                  </div>
                  <div className="col">
                    <div
                      style={{
                        fontSize: 18,
                        fontWeight: 800,
                        color: '#E8833A',
                      }}
                    >
                      {incomeBySource.cumples}€
                    </div>
                    <div
                      style={{
                        color: 'var(--gris)',
                        fontSize: 12,
                      }}
                    >
                      Cumpleaños
                    </div>
                  </div>
                </div>
              </div>,
            ],
          },
          {
            key: 'caja',
            icon: '💵',
            title: 'Caja de efectivo',
            summary: 'Toca para ver la caja',
            content: [<CashBoxWidget />],
          },
          {
            key: 'mensual',
            icon: '📊',
            title: 'Ingresos y gastos por mes',
            summary: fiscalLabel,
            content: [
              <div
                className="card"
                style={{
                  marginTop: 14,
                }}
              >
                <h3
                  style={{
                    marginTop: 0,
                  }}
                >
                  💶 Ingresos y gastos por mes ({fiscalLabel})
                </h3>
                <p
                  style={{
                    fontSize: 12,
                    color: 'var(--gris)',
                    marginTop: -4,
                  }}
                >
                  Aquí entra <b>todo</b>: cuotas, matrículas y bonos; talleres y cumpleaños (en
                  mostaza y naranja, también su pago a profesoras y materiales); y como gastos lo
                  que apuntas en Gastos{' '}
                  <b>más el pago a profesoras de clases semanales, talleres y cumpleaños</b>. Lo{' '}
                  <b>rayado</b> es previsión: pagos sin validar, cuotas del alumnado activo aún sin
                  pago, gastos fijos del mes que faltan por apuntar, y los meses futuros.
                </p>
                {fin.alerts.length > 0 && (
                  <div
                    style={{
                      fontSize: 12,
                      color: '#8a5a00',
                      background: '#FFF3D6',
                      borderRadius: 8,
                      padding: '8px 10px',
                      marginBottom: 10,
                    }}
                  >
                    {fin.alerts.map((a, i) => (
                      <div key={i} style={{ marginBottom: 3 }}>
                        ⚠️ {a}
                      </div>
                    ))}
                  </div>
                )}
                <IncomeExpenseChart rows={fin.rows} currentKey={currentKey} />
              </div>,
            ],
          },
        ]}
      />
    </div>
  );
}
