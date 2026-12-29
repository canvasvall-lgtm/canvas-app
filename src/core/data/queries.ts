import { sb } from '../supabase';

// Un DELETE que "no encuentra" filas (por falta de permiso o porque ya no existe) NO da error en Supabase:
// esta función lo convierte en un error visible para que nunca parezca que "no pasa nada".
export async function sbDeleteChecked(query) {
  const { data, error } = await query.select();
  if (error) return { error, data: null };
  if (!data || data.length === 0) {
    return {
      error: {
        message:
          'no se ha borrado nada: la base de datos no ha permitido borrar ese registro (falta el permiso de borrado) o ya no existía. Recarga la app; si sigue igual, avísame con este mensaje.',
      },
      data: [],
    };
  }
  return { error: null, data };
}

// Igual que sbDeleteChecked, pero para cambios (UPDATE): avisa si no se ha cambiado nada en vez de fallar en silencio
export async function sbUpdateChecked(query, what) {
  const { data, error } = await query.select();
  let msg = null;
  if (error) msg = error.message;
  else if (!data || data.length === 0)
    msg =
      'la base de datos no ha permitido el cambio (o ese registro ya no existe). Recarga la app e inténtalo de nuevo.';
  if (msg) {
    alert('No se ha podido ' + (what || 'guardar el cambio') + ': ' + msg);
    return false;
  }
  return true;
}

// Supabase devuelve como máximo 1000 filas por consulta: esta función las pide por tramos
export async function sbAll(table, apply?: any) {
  async function run(ordered) {
    let all = [];
    for (let from = 0; from < 100000; from += 1000) {
      let q = sb.from(table).select('*');
      if (apply) q = apply(q);
      if (ordered) q = q.order('id', { ascending: true });
      const { data, error } = await q.range(from, from + 999);
      if (error) return { data: all, error };
      all = all.concat(data || []);
      if (!data || data.length < 1000) break;
    }
    return { data: all, error: null };
  }
  let r = await run(true);
  if (r.error) r = await run(false);
  return r;
}
