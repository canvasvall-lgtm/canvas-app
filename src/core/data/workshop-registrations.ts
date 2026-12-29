import { sb } from '../supabase';

export function alreadyRegisteredKey(workshopId, name) {
  return (
    'ws_reg_' +
    workshopId +
    '_' +
    String(name || '')
      .trim()
      .toLowerCase()
  );
}

export function wasRegisteredHere(workshopId, name) {
  try {
    return !!localStorage.getItem(alreadyRegisteredKey(workshopId, name));
  } catch (e) {
    return false;
  }
}

export function rememberRegistered(workshopId, name) {
  try {
    localStorage.setItem(alreadyRegisteredKey(workshopId, name), '1');
  } catch (e) {}
}

export async function alreadyInWorkshop(workshopId, name) {
  if (wasRegisteredHere(workshopId, name)) return true;
  try {
    const { data } = await sb
      .from('workshop_registrations')
      .select('id')
      .eq('workshop_id', workshopId)
      .ilike('student_name', String(name || '').trim())
      .limit(1);
    return !!(data && data.length);
  } catch (e) {
    return false;
  }
}
