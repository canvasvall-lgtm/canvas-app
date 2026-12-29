import { useEffect, useState } from 'react';
import { sb } from '../../../core/supabase';

export function TeamActivityFeed() {
  const SEEN_KEY = 'ceo_activity_seen';
  const [seenAt, setSeenAt] = useState(null);
  const [items, setItems] = useState(null);
  const isTeam = (n) =>
    n &&
    String(n).trim().toLowerCase() !== 'dirección' &&
    String(n).trim().toLowerCase() !== 'direccion';
  async function load() {
    const { data: st } = await sb
      .from('app_settings')
      .select('value')
      .eq('key', SEEN_KEY)
      .maybeSingle();
    const since = st && st.value ? st.value : new Date(Date.now() - 14 * 86400000).toISOString();
    setSeenAt(since);
    const day = since.slice(0, 10);
    const [mat, cln, notes, canc, ovr, pay, profs, grps] = await Promise.all([
      sb.from('material_requests').select('*').gt('created_at', since),
      sb.from('cleaning_requests').select('*').gt('created_at', since),
      sb.from('class_notes').select('*').gt('created_at', since),
      sb.from('cancelled_sessions').select('*').gt('created_at', since),
      sb.from('session_teacher_overrides').select('*').gt('created_at', since),
      sb.from('payments').select('*').eq('status', 'cash_reported').gte('upload_date', day),
      sb.from('profiles').select('id,display_name'),
      sb.from('groups').select('id,name,day'),
    ]);
    const pn = {};
    (profs.data || []).forEach((p) => {
      pn[p.id] = p.display_name;
    });
    const gn = {};
    (grps.data || []).forEach((g) => {
      gn[g.id] = g.name + (g.day ? ' (' + g.day + ')' : '');
    });
    const out = [];
    (mat.data || [])
      .filter((r) => isTeam(r.requested_by))
      .forEach((r) =>
        out.push({
          at: r.created_at,
          icon: '🧺',
          text:
            r.requested_by +
            ' ha añadido a Pedidos: «' +
            r.item_name +
            '»' +
            (r.urgency ? ' (' + r.urgency + ')' : ''),
        }),
      );
    (cln.data || [])
      .filter((r) => isTeam(r.requested_by))
      .forEach((r) =>
        out.push({
          at: r.created_at,
          icon: '🧹',
          text:
            r.requested_by +
            ' ha añadido un aviso de limpieza: ' +
            r.area +
            (r.note ? ' — ' + r.note : ''),
        }),
      );
    (notes.data || [])
      .filter((r) => isTeam(r.teacher_name))
      .forEach((r) =>
        out.push({
          at: r.created_at,
          icon: '📝',
          text:
            r.teacher_name +
            ' ha dejado una nota' +
            (gn[r.group_id] ? ' en ' + gn[r.group_id] : '') +
            ': «' +
            String(r.message || '').slice(0, 80) +
            '»',
        }),
      );
    (canc.data || [])
      .filter((r) => isTeam(r.cancelled_by))
      .forEach((r) =>
        out.push({
          at: r.created_at,
          icon: '🚫',
          text:
            r.cancelled_by +
            ' ha cancelado la clase ' +
            (gn[r.group_id] || '') +
            ' del ' +
            r.session_date,
        }),
      );
    (ovr.data || [])
      .filter((r) => isTeam(r.created_by))
      .forEach((r) =>
        out.push({
          at: r.created_at,
          icon: '🔁',
          text:
            r.created_by +
            ' ha puesto sustituta (' +
            r.substitute_teacher +
            ') en ' +
            (gn[r.group_id] || 'una clase') +
            ' el ' +
            r.session_date,
        }),
      );
    (pay.data || [])
      .filter((r) => isTeam(r.reported_by))
      .forEach((r) =>
        out.push({
          at: (r.upload_date || '') + 'T12:00:00Z',
          icon: '💶',
          text:
            r.reported_by +
            ' ha anotado que ' +
            (pn[r.student_id] || 'un alumno/a') +
            ' ha pagado en efectivo' +
            (r.amount ? ' (' + r.amount + ' €)' : ''),
        }),
      );
    out.sort((a, b) => (a.at < b.at ? 1 : -1));
    setItems(out);
  }
  useEffect(() => {
    load();
  }, []);
  async function markSeen() {
    const now = new Date().toISOString();
    const { error } = await sb
      .from('app_settings')
      .upsert([{ key: SEEN_KEY, value: now }], { onConflict: 'key' });
    if (error) {
      alert('No se ha podido marcar como visto: ' + error.message);
      return;
    }
    load();
  }
  if (!items || items.length === 0) return null;
  return (
    <div className="card" style={{ marginBottom: 14, borderLeft: '4px solid var(--mostaza)' }}>
      <div style={{ fontWeight: 800, color: 'var(--azul-oscuro)', marginBottom: 6 }}>
        {'👩‍🏫 Movimientos del equipo (' + items.length + ')'}
      </div>
      {items.slice(0, 15).map((it, i) => (
        <div key={i} style={{ fontSize: 13, padding: '3px 0', borderBottom: '1px solid #EEF2F8' }}>
          {it.icon + ' ' + it.text}
          <span style={{ color: 'var(--gris)', fontSize: 11 }}>
            {' · ' +
              new Date(it.at).toLocaleString('es-ES', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              })}
          </span>
        </div>
      ))}
      {items.length > 15 && (
        <div style={{ fontSize: 12, color: 'var(--gris)', marginTop: 4 }}>
          {'…y ' + (items.length - 15) + ' más'}
        </div>
      )}
      <button
        className="btn-ghost"
        style={{ marginTop: 8, fontSize: 12, padding: '4px 10px' }}
        onClick={markSeen}
      >
        ✓ Vistas
      </button>
    </div>
  );
}
