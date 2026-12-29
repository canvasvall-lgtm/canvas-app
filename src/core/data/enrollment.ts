import { courseAwareNow } from '../../domain/course';
import { FLEX_MONTHLY_FEE } from '../../domain/fees';
import { sb } from '../supabase';
import { sbDeleteChecked } from './queries';

export async function applyPendingModeChangeIfDue(profile, onApplied) {
  if (!profile.pending_enrollment_mode) return;
  const now = courseAwareNow();
  const dueKey = profile.pending_mode_year * 12 + profile.pending_mode_month;
  const nowKey = now.year * 12 + now.month;
  if (dueKey > nowKey) return;
  const update: any = {
    enrollment_mode: profile.pending_enrollment_mode,
    pending_enrollment_mode: null,
    pending_mode_year: null,
    pending_mode_month: null,
  };
  if (profile.pending_enrollment_mode === 'flex') {
    update.group_id = null;
    update.fee = FLEX_MONTHLY_FEE;
  }
  await sb.from('profiles').update(update).eq('id', profile.id);
  if (onApplied) onApplied();
}

// Si alguien se queda sin clase principal pero tiene una fila "extra" huérfana (sin ninguna otra clase),
// la ascendemos automáticamente a principal — nunca debería quedarse a medias entre las dos.
export async function healOrphanExtraClass(profile, onHealed) {
  if (profile.group_id) return; // ya tiene clase principal, nada que reparar
  const { data: extras } = await sb.from('student_groups').select('*').eq('student_id', profile.id);
  if (!extras || extras.length === 0) return; // no tiene ninguna clase extra tampoco, está bien así
  if (extras.length > 1) return; // caso ambiguo con varias extras: mejor que lo revise dirección a mano
  const { data: g } = await sb.from('groups').select('*').eq('id', extras[0].group_id).single();
  const { error: updErr } = await sb
    .from('profiles')
    .update({ group_id: extras[0].group_id, fee: g?.fee || 0 })
    .eq('id', profile.id);
  if (updErr) return; // no se pudo reparar; se reintentará en la próxima carga
  const { error: delErr } = await sbDeleteChecked(
    sb.from('student_groups').delete().eq('id', extras[0].id),
  );
  if (delErr) return; // la clase principal ya quedó bien puesta; la fila extra sobrante se limpiará en otra pasada
  if (onHealed) onHealed();
}
