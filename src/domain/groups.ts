import { ageFromBirthdate } from './dates';

export const MAX = 8;

export function capOf(g) {
  return g.max_capacity || MAX;
}

export function classColor(name) {
  if (!name) return '#8A93A6';
  if (name.includes('Aerograf')) return '#E9A800';
  if (name.includes('Infantil')) return '#6FC2D8';
  if (name.includes('Juvenil')) return '#4FBF8B';
  if (name.includes('Adultos')) return '#2350A0';
  if (name.includes('Acuarela')) return '#9B6FD8';
  if (name.includes('Textil') || name.includes('Manos Creativas')) return '#F0932B';
  return '#8A93A6';
}

export function classCategory(name) {
  if (/aerograf/i.test(name)) return 'aerografia';
  if (/infantil|juvenil|manos creativas/i.test(name)) return 'ninos';
  if (/adultos|acuarela|arte textil/i.test(name)) return 'adultos';
  return 'otro';
}

export function occCounts(rows, groupId, date) {
  const r = (rows || []).find((x) => x.group_id === groupId && x.session_date === date);
  return {
    cancels: r ? r.cancels : 0,
    bookings: r ? r.bookings : 0,
  };
}

export function ageWarningForGroup(birthdate, group) {
  if (!group || (!group.min_age && !group.max_age)) return null;
  const age = ageFromBirthdate(birthdate);
  if (age === null) return null;
  if ((group.min_age && age < group.min_age) || (group.max_age && age > group.max_age)) {
    return `⚠️ Cuidado: esta clase está pensada para edades de ${group.min_age || '?'} a ${group.max_age || '?'} años, y la fecha de nacimiento indicada da ${age} años. Revisa que sea la fecha de nacimiento del alumno/a, no la del adulto responsable.`;
  }
  return null;
}

export function effectiveRoster(g, profilesArr, extraEnrollments, familyMembers) {
  const extra = (profilesArr || [])
    .filter((p) => p.role === 'student' && p.group_id === g.id)
    .map((p) => p.display_name);
  const extra2 = (extraEnrollments || [])
    .filter((e) => e.group_id === g.id)
    .map((e) => {
      const p = (profilesArr || []).find((pp) => pp.id === e.student_id);
      return p ? p.display_name : null;
    })
    .filter(Boolean);
  const extra3 = (familyMembers || [])
    .filter((f) => f.group_id === g.id)
    .map((f) => f.display_name);
  const combined = [...(g.students || []), ...extra, ...extra2, ...extra3];
  // Deduplicar: evita contar dos veces a quien aparezca en más de una fuente
  // (p. ej. su propia clase registrada también por error como "clase extra" suya)
  return [...new Set(combined)];
}

export function dayAttendees(
  g,
  date,
  {
    profiles,
    extraEnrollments,
    familyMembers,
    allBookings,
    allCancellations,
    allFamilyCancellations,
  },
) {
  // Alumnado fijo de esa clase, menos quien haya cancelado justo ese día (también familiares que vienen con un titular)
  const cancelledNames = [
    ...(allCancellations || [])
      .filter((c) => c.group_id === g.id && c.session_date === date)
      .map((c) => (profiles || []).find((p) => p.id === c.student_id)?.display_name),
    ...(allFamilyCancellations || [])
      .filter((c) => c.group_id === g.id && c.session_date === date)
      .map((c) => (familyMembers || []).find((f) => f.id === c.family_member_id)?.display_name),
  ].filter(Boolean);
  const fixedRoster = effectiveRoster(g, profiles, extraEnrollments, familyMembers)
    .filter((name) => !cancelledNames.includes(name))
    .map((name) => ({ name, type: 'fija' }));
  // Alumnado que ha reservado esa sesión concreta (flexible, bono, o recuperación)
  const bookedRoster = (allBookings || [])
    .filter((b) => b.group_id === g.id && b.session_date === date)
    .map((b) => {
      const p = (profiles || []).find((pp) => pp.id === b.student_id);
      const label =
        b.booking_type === 'flex'
          ? 'flexible'
          : b.booking_type === 'bono'
            ? 'bono'
            : 'recuperación';
      return { name: p?.display_name || 'Alumno/a desconocido', type: label };
    });
  // Sin repetidos: si ya está en el alumnado fijo (o reservó dos veces la misma sesión), solo aparece una vez
  const seenNames = new Set(fixedRoster.map((a) => a.name));
  const uniqueBooked = bookedRoster.filter((a) => {
    if (seenNames.has(a.name)) return false;
    seenNames.add(a.name);
    return true;
  });
  return [...fixedRoster, ...uniqueBooked];
}

export function hoursOfGroup(g) {
  const [h1, m1] = g.time_start.split(':').map(Number),
    [h2, m2] = g.time_end.split(':').map(Number);
  return (h2 * 60 + m2 - (h1 * 60 + m1)) / 60;
}
