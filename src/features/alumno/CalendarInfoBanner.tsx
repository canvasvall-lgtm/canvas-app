import { SCHOOL_CLOSURES, nextClosure } from '../../domain/course';
import { MN, todayISO } from '../../domain/dates';
import { COURSE_END, COURSE_START, COURSE_START_YEAR } from '../../domain/settings';

export function CalendarInfoBanner({ enrollmentStartYear, enrollmentStartMonth }: any) {
  const inCourse = todayISO >= COURSE_START && todayISO <= COURSE_END;
  const closureToday = SCHOOL_CLOSURES.find((c) => todayISO >= c.start && todayISO <= c.end);
  const upcoming = nextClosure(todayISO);
  let msg;
  const hasLaterStart =
    enrollmentStartYear &&
    enrollmentStartMonth &&
    enrollmentStartYear * 12 + enrollmentStartMonth >
      COURSE_START_YEAR * 12 + parseInt(COURSE_START.slice(5, 7));
  if (hasLaterStart) {
    msg = `Tu clase concreta empieza en ${MN[enrollmentStartMonth]} de ${enrollmentStartYear} — más tarde que el resto del curso, no te preocupes si tu clase no ha empezado aún.`;
  } else if (!inCourse && todayISO < COURSE_START) {
    const d = new Date(COURSE_START + 'T00:00:00');
    msg = `Las clases del nuevo curso empiezan el ${d.getDate()} de ${MN[d.getMonth() + 1]} de ${d.getFullYear()}, siguiendo el calendario escolar de Castilla y León.`;
  } else if (closureToday) {
    msg = `Hoy no hay clase: ${closureToday.label}.`;
  } else if (upcoming) {
    const d = new Date(upcoming.start + 'T00:00:00');
    msg = `Próximo día sin clase: ${d.getDate()} de ${MN[d.getMonth() + 1]} — ${upcoming.label}.`;
  } else {
    msg = 'La academia sigue el calendario escolar oficial de Castilla y León.';
  }
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
        fontSize: 13,
        color: 'var(--gris)',
        borderLeft: '4px solid var(--azul-claro)',
      }}
    >
      📅 {msg}
    </div>
  );
}
