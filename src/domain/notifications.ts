import { isSchoolDay, nextClosure } from './course';
import { DNF, MN, NOW, toLocalISO, todayISO } from './dates';
import { computeDueMonth } from './fees';
import { capOf, effectiveRoster } from './groups';

export function getStudentNotifications(
  profile,
  group,
  extraGroups,
  payments,
  classNotes,
  lastCheck,
) {
  const items = [];
  const due = computeDueMonth(profile, payments);
  if (due) {
    const duePayment = payments.find((p) => p.year === due.year && p.month === due.month);
    if (!duePayment || duePayment.status === 'pending') {
      items.push({
        text: `Falta subir el justificante de ${MN[due.month]}`,
        urgent: true,
      });
    }
  }
  [group, ...(extraGroups || [])].filter(Boolean).forEach((g) => {
    if ((g.current_count || 0) <= 2) {
      items.push({
        text: `Tu clase de ${g.name} tiene pocos alumnos — podría no salir`,
        urgent: true,
      });
    }
  });
  if (lastCheck) {
    const since = new Date(lastCheck);
    const newNotes = (classNotes || []).filter((n) => new Date(n.created_at) > since);
    if (newNotes.length > 0) {
      items.push({
        text: `${newNotes.length} mensaje${newNotes.length !== 1 ? 's' : ''} nuevo${newNotes.length !== 1 ? 's' : ''} de tu profesora`,
        urgent: false,
      });
    }
  }
  const upcoming = nextClosure(todayISO);
  if (upcoming) {
    const d = new Date(upcoming.start + 'T00:00:00');
    const daysUntil = Math.round(
      ((d as any) - (new Date(todayISO + 'T00:00:00') as any)) / 86400000,
    );
    if (daysUntil >= 0 && daysUntil <= 7) {
      items.push({
        text: `${upcoming.label} el ${d.getDate()}/${d.getMonth() + 1} — ese día no hay clase`,
        urgent: false,
      });
    }
  }
  return items;
}

export function getMissingAttendance(
  profile,
  groups,
  overrides,
  cancelledSessions,
  attendance,
  lookbackDays,
) {
  const myGroups = groups.filter((g) => g.teacher === profile.teacher_name);
  const missing = [];
  const seen = new Set();
  for (let i = 1; i <= lookbackDays; i++) {
    const d = new Date(NOW);
    d.setDate(d.getDate() - i);
    const date = toLocalISO(d);
    if (!isSchoolDay(date)) continue;
    const dow = ((d.getDay() + 6) % 7) + 1;
    // Clases propias ese día
    myGroups.forEach((g) => {
      if (g.day !== dow) return;
      if (g.start_date && date < g.start_date) return;
      if ((cancelledSessions || []).some((c) => c.group_id === g.id && c.session_date === date))
        return;
      const key = g.id + '::' + date;
      if (seen.has(key)) return;
      seen.add(key);
      const hasAttendance = attendance.some((a) => a.group_id === g.id && a.session_date === date);
      if (!hasAttendance) missing.push({ group: g, date });
    });
    // Clases donde sustituyó ese día
    (overrides || [])
      .filter((o) => o.session_date === date && o.substitute_teacher === profile.teacher_name)
      .forEach((o) => {
        const g = groups.find((gg) => gg.id === o.group_id);
        if (!g) return;
        const key = g.id + '::' + date;
        if (seen.has(key)) return;
        seen.add(key);
        const hasAttendance = attendance.some(
          (a) => a.group_id === g.id && a.session_date === date,
        );
        if (!hasAttendance) missing.push({ group: g, date });
      });
  }
  return missing.sort((a, b) => b.date.localeCompare(a.date));
}

export function getTeacherNotifications(
  profile,
  groups,
  allProfiles,
  extraEnrollments,
  familyMembers,
  lastCheck,
) {
  const items = [];
  const myGroups = groups.filter((g) => g.teacher === profile.teacher_name && g.active !== false);
  myGroups.forEach((g) => {
    const roster = effectiveRoster(g, allProfiles, extraEnrollments, familyMembers);
    if (roster.length <= 2) {
      items.push({
        text: `${g.name} (${DNF[g.day - 1]} ${g.time_start}) tiene pocos alumnos`,
        urgent: true,
      });
    } else if (roster.length >= capOf(g)) {
      items.push({
        text: `${g.name} (${DNF[g.day - 1]} ${g.time_start}) está al completo`,
        urgent: false,
      });
    }
  });
  if (lastCheck) {
    const since = new Date(lastCheck);
    const myGroupIds = myGroups.map((g) => g.id);
    const newDirect = allProfiles.filter(
      (p) =>
        p.role === 'student' &&
        myGroupIds.includes(p.group_id) &&
        p.created_at &&
        new Date(p.created_at) > since,
    );
    const newExtra = (extraEnrollments || []).filter(
      (e) => myGroupIds.includes(e.group_id) && e.created_at && new Date(e.created_at) > since,
    );
    const newFamily = (familyMembers || []).filter(
      (f) => myGroupIds.includes(f.group_id) && f.created_at && new Date(f.created_at) > since,
    );
    const total = newDirect.length + newExtra.length + newFamily.length;
    if (total > 0) {
      items.push({
        text: `${total} alumno${total !== 1 ? 's' : ''} nuevo${total !== 1 ? 's' : ''} en tus clases`,
        urgent: false,
      });
    }
  }
  return items;
}

export function getCEONotifications(
  groups,
  profiles,
  extraEnrollments,
  familyMembers,
  payments,
  pendingVouchers,
) {
  const items = [];
  const students = profiles.filter((p) => p.role === 'student');
  const enrolled = students.filter((s) => s.group_id || s.enrollment_mode === 'flex');
  const incomplete = students.length - enrolled.length;
  if (incomplete > 0)
    items.push({
      text: `${incomplete} inscripción${incomplete !== 1 ? 'es' : ''} sin completar (sin elegir clase)`,
      urgent: true,
    });
  const lowOcc = groups.filter(
    (g) => effectiveRoster(g, profiles, extraEnrollments, familyMembers).length <= 2,
  );
  if (lowOcc.length > 0)
    items.push({
      text: `${lowOcc.length} clase${lowOcc.length !== 1 ? 's' : ''} con muy pocos alumnos`,
      urgent: true,
    });
  const uploaded = payments.filter((p) => p.status === 'uploaded').length;
  if (uploaded > 0)
    items.push({
      text: `${uploaded} justificante${uploaded !== 1 ? 's' : ''} pendiente${uploaded !== 1 ? 's' : ''} de validar`,
      urgent: false,
    });
  const whatsapp = payments.filter((p) => p.status === 'whatsapp').length;
  if (whatsapp > 0)
    items.push({
      text: `${whatsapp} aviso${whatsapp !== 1 ? 's' : ''} por WhatsApp pendiente${whatsapp !== 1 ? 's' : ''} de validar`,
      urgent: false,
    });
  const cash = payments.filter((p) => p.status === 'cash_reported').length;
  if (cash > 0)
    items.push({
      text: `${cash} pago${cash !== 1 ? 's' : ''} en efectivo reportado${cash !== 1 ? 's' : ''} por profesoras, pendiente${cash !== 1 ? 's' : ''} de validar`,
      urgent: false,
    });
  if ((pendingVouchers || 0) > 0)
    items.push({
      text: `🎁 ${pendingVouchers} pedido${pendingVouchers !== 1 ? 's' : ''} de bono regalo por validar (Otros → Bonos → Bonos regalo)`,
      urgent: true,
    });
  return items;
}
