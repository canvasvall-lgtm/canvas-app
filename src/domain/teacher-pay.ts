import { datesInMonthForWeekday } from './course';
import { groupFeeIn, studentFeeOverride } from './fees';
import { effectiveRoster, hoursOfGroup } from './groups';

export function tierBonusFor(n, tiers) {
  const t = tiers.find((t) => n >= t.min_students && n <= t.max_students);
  return t ? t.bonus_per_hour : 0;
}

export function computeTeacherPay(
  year,
  month,
  { groups, attendance, rates, tiers, overrides, cancelledSessions },
) {
  const seen = {};
  attendance.forEach((a) => {
    const d = new Date(a.session_date + 'T00:00:00');
    if (d.getFullYear() !== year || d.getMonth() + 1 !== month) return;
    // Si esta sesión concreta se canceló puntualmente ("Esta semana"), nunca cuenta para el pago,
    // aunque hubiera quedado algún registro de asistencia de antes de cancelarla.
    if (
      (cancelledSessions || []).some(
        (c) => c.group_id === a.group_id && c.session_date === a.session_date,
      )
    )
      return;
    const k = a.group_id + '::' + a.session_date;
    seen[k] = seen[k] || { present: 0 };
    if (a.status === 'pr') seen[k].present++;
  });
  const sessions = Object.keys(seen).map((k) => {
    const [gid, date] = k.split('::');
    return {
      gid: parseInt(gid),
      date,
      present: seen[k].present,
    };
  });
  const byTeacher = {};
  sessions.forEach((s) => {
    const g = groups.find((gg) => gg.id === s.gid);
    if (!g) return;
    if (g.pay_model === 'revenue_share') return; // esta clase se paga por reparto de ingresos, no por horas
    // Si hay una sustitución para esta clase concreta ese día, el pago va a la sustituta, no a la profesora habitual
    const override = (overrides || []).find(
      (o) => o.group_id === s.gid && o.session_date === s.date,
    );
    const teacherOfDay = override ? override.substitute_teacher : g.teacher;
    const hours = hoursOfGroup(g);
    const rate = rates.find((r) => r.teacher_name === teacherOfDay)?.rate_per_hour || 0;
    // El incentivo depende de cuántos alumnos asistieron ese día (no de los inscritos de hoy)
    const bonus = tierBonusFor(s.present, tiers);
    byTeacher[teacherOfDay] = byTeacher[teacherOfDay] || {
      hours: 0,
      total: 0,
      sessions: 0,
    };
    byTeacher[teacherOfDay].hours += hours;
    byTeacher[teacherOfDay].sessions += 1;
    byTeacher[teacherOfDay].total += hours * (rate + bonus);
  });
  return byTeacher;
}

export function computeRevenueShareForTeacher(
  teacherName,
  year,
  month,
  { groups, profiles, extraEnrollments, familyMembers },
) {
  // Para clases con modelo de reparto de ingresos (ej: Aerografía, Manos Creativas, Arte Textil):
  // la profesora cobra un % de los ingresos reales de esa clase, no por horas dadas.
  const myGroups = groups.filter(
    (g) => g.teacher === teacherName && g.pay_model === 'revenue_share' && g.active !== false,
  );
  let total = 0;
  const details = [];
  const askedKey = year * 12 + month;
  myGroups.forEach((g) => {
    if (g.start_date) {
      const startKey = parseInt(g.start_date.slice(0, 4)) * 12 + parseInt(g.start_date.slice(5, 7));
      if (askedKey < startKey) return; // esa clase todavía no había empezado ese mes
    }
    const rosterNames = effectiveRoster(g, profiles, extraEnrollments, familyMembers);
    const roster = rosterNames.length;
    const gFee = groupFeeIn(g.fee, g.id, year, month);
    let revenueRaw = 0;
    rosterNames.forEach((nm) => {
      const pr = (profiles || []).find((x) => x.display_name === nm);
      const onlyThis =
        pr &&
        pr.group_id === g.id &&
        !(extraEnrollments || []).some((e) => e.student_id === pr.id) &&
        !(familyMembers || []).some((f) => f.parent_id === pr.id);
      const ov =
        onlyThis && (pr.payment_type || 'monthly') === 'monthly'
          ? studentFeeOverride(pr.id, year, month)
          : null;
      revenueRaw += ov != null ? ov : gFee;
    });
    const revenue = Math.round(revenueRaw * 100) / 100;
    const pct = g.revenue_share_pct != null ? g.revenue_share_pct : 0.75;
    const share = Math.round(revenue * pct * 100) / 100;
    total += share;
    details.push({ group: g.name, roster, fee: gFee, revenue, pct, share });
  });
  return { total: Math.round(total * 100) / 100, details };
}

// Talleres de cumpleaños: reparto 75% profesora / 25% academia, sobre el precio real de cada evento asignado a esa profesora ese mes
export function computeBirthdayPayForTeacher(teacherName, year, month, birthdayWorkshops) {
  const askedKey = year * 12 + month;
  let total = 0;
  const details = [];
  (birthdayWorkshops || [])
    .filter((b) => b.teacher === teacherName)
    .forEach((b) => {
      const d = new Date(b.event_date + 'T00:00:00');
      const key = d.getFullYear() * 12 + (d.getMonth() + 1);
      if (key !== askedKey) return;
      const share = Math.round((b.total_price || 0) * 0.75 * 100) / 100;
      total += share;
      details.push({ date: b.event_date, totalPrice: b.total_price, share });
    });
  return { total: Math.round(total * 100) / 100, details };
}

// Talleres monográficos (acuarela, etc.): reparto editable por taller, sobre los ingresos VALIDADOS de ese taller,
// asignado al mes de inicio del propio taller.
export function computeWorkshopPayForTeacher(
  teacherName,
  year,
  month,
  workshops,
  workshopRegistrations,
) {
  const askedKey = year * 12 + month;
  let total = 0;
  const details = [];
  (workshops || [])
    .filter((w) => w.teacher === teacherName)
    .forEach((w) => {
      const d = new Date(w.start_date + 'T00:00:00');
      const key = d.getFullYear() * 12 + (d.getMonth() + 1);
      if (key !== askedKey) return;
      const income = (workshopRegistrations || [])
        .filter((r) => r.workshop_id === w.id && r.status === 'validated')
        .reduce((s, r) => s + (r.amount || 0), 0);
      const pct = w.revenue_share_pct != null ? w.revenue_share_pct : 0.75;
      const share = Math.round(income * pct * 100) / 100;
      total += share;
      details.push({ name: w.name, income, pct, share });
    });
  return { total: Math.round(total * 100) / 100, details };
}

export function estimateTeacherPay(
  teacherName,
  year,
  month,
  { groups, profiles, extraEnrollments, familyMembers, rates, tiers, cancelledSessions },
) {
  const myGroups = groups.filter(
    (g) => g.teacher === teacherName && g.pay_model !== 'revenue_share' && g.active !== false,
  );
  const rate = rates.find((r) => r.teacher_name === teacherName)?.rate_per_hour || 0;
  let sessions = 0,
    hours = 0,
    total = 0;
  myGroups.forEach((g) => {
    const allDates = datesInMonthForWeekday(year, month, g.day, g.start_date);
    // No contamos las fechas concretas que se hayan cancelado puntualmente (aunque el grupo siga activo)
    const dates = allDates.filter(
      (d) => !(cancelledSessions || []).some((c) => c.group_id === g.id && c.session_date === d),
    );
    if (dates.length === 0) return;
    const groupHours = hoursOfGroup(g);
    const students = effectiveRoster(g, profiles, extraEnrollments, familyMembers).length;
    const bonus = tierBonusFor(students, tiers);
    sessions += dates.length;
    hours += dates.length * groupHours;
    total += dates.length * groupHours * (rate + bonus);
  });
  return {
    sessions,
    hours: Math.round(hours * 10) / 10,
    total: Math.round(total * 100) / 100,
  };
}

export function computeTeacherSessionsDetail(
  teacherName,
  year,
  month,
  { groups, attendance, rates, tiers, overrides, cancelledSessions },
) {
  const seen = {};
  attendance.forEach((a) => {
    const d = new Date(a.session_date + 'T00:00:00');
    if (d.getFullYear() !== year || d.getMonth() + 1 !== month) return;
    if (
      (cancelledSessions || []).some(
        (c) => c.group_id === a.group_id && c.session_date === a.session_date,
      )
    )
      return;
    const k = a.group_id + '::' + a.session_date;
    seen[k] = seen[k] || { present: 0 };
    if (a.status === 'pr') seen[k].present++;
  });
  const rate = rates.find((r) => r.teacher_name === teacherName)?.rate_per_hour || 0;
  const rows = Object.keys(seen)
    .map((k) => {
      const [gid, date] = k.split('::');
      const g = groups.find((gg) => gg.id === parseInt(gid));
      if (!g) return null;
      if (g.pay_model === 'revenue_share') return null; // se paga por reparto de ingresos, no por horas (igual que en el total de la tarjeta)
      const override = (overrides || []).find(
        (o) => o.group_id === parseInt(gid) && o.session_date === date,
      );
      const teacherOfDay = override ? override.substitute_teacher : g.teacher;
      if (teacherOfDay !== teacherName) return null;
      const hours = hoursOfGroup(g);
      const students = g.current_count || 0;
      const bonus = tierBonusFor(seen[k].present, tiers);
      return {
        date,
        groupName: g.name + (override ? ' (sustitución)' : ''),
        day: g.day,
        hours,
        students,
        present: seen[k].present,
        rate,
        bonus,
        subtotal: Math.round(hours * (rate + bonus) * 100) / 100,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date));
  return rows;
}
