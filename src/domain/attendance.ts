import { isSchoolDay } from './course';
import { NOW, toLocalISO } from './dates';
import { COURSE_START } from './settings';

export function computeAttendanceStats(groups, overrides, cancelledSessions, attendance, days) {
  const att = new Set((attendance || []).map((a) => a.group_id + '::' + a.session_date));
  const cancelled = new Set(
    (cancelledSessions || []).map((c) => c.group_id + '::' + c.session_date),
  );
  const ovr = {};
  (overrides || []).forEach((o) => {
    ovr[o.group_id + '::' + o.session_date] = o.substitute_teacher;
  });
  const by = {};
  for (let i = 1; i <= days; i++) {
    const d = new Date(NOW);
    d.setDate(d.getDate() - i);
    const date = toLocalISO(d);
    if (date < COURSE_START || !isSchoolDay(date)) continue;
    const dow = ((d.getDay() + 6) % 7) + 1;
    groups.forEach((g) => {
      if (g.active === false || g.day !== dow || !g.teacher) return;
      if (g.start_date && date < g.start_date) return;
      const key = g.id + '::' + date;
      if (cancelled.has(key)) return;
      const t = ovr[key] || g.teacher;
      if (!by[t]) by[t] = { done: 0, total: 0, missing: [] };
      by[t].total++;
      if (att.has(key)) by[t].done++;
      else by[t].missing.push({ group: g, date });
    });
  }
  return by;
}
