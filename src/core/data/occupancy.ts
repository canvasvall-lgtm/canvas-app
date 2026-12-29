import { addDaysISO, toLocalISO } from '../../domain/dates';
import { sb } from '../supabase';
import { sbAll } from './queries';

// ===== Ocupación real de las sesiones (lo que cuenta la base de datos al reservar) =====
// Un alumno no puede leer las reservas ni las faltas de los demás, así que el servidor
// (función session_occupancy) nos da los totales por clase y día.
export async function loadOccupancy() {
  const from = addDaysISO(toLocalISO(new Date()), -7);
  const to = addDaysISO(toLocalISO(new Date()), 60);
  const { data, error } = await sb.rpc('session_occupancy', {
    p_from: from,
    p_to: to,
  });
  if (!error && Array.isArray(data)) return data;
  // Plan B (si todavía no se ha creado la función en Supabase): lo que el alumno puede leer
  const [c, b] = await Promise.all([
    sbAll('session_cancellations'),
    sbAll('session_bookings', (q) => q.is('cancelled_at', null)),
  ]);
  const map = {};
  (c.data || []).forEach((x) => {
    const k = x.group_id + '|' + x.session_date;
    (map[k] = map[k] || {
      group_id: x.group_id,
      session_date: x.session_date,
      cancels: 0,
      bookings: 0,
    }).cancels++;
  });
  (b.data || []).forEach((x) => {
    const k = x.group_id + '|' + x.session_date;
    (map[k] = map[k] || {
      group_id: x.group_id,
      session_date: x.session_date,
      cancels: 0,
      bookings: 0,
    }).bookings++;
  });
  return Object.values(map);
}
