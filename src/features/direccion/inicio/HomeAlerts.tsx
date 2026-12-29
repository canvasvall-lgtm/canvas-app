import { useEffect, useState } from 'react';
import { sb } from '../../../core/supabase';

export function HomeAlerts({ pendingVouchers, workshopRegs, workshops }) {
  const SEEN_KEY = 'ceo_workshop_regs_seen';
  const [vouchers, setVouchers] = useState([]);
  const [seenAt, setSeenAt] = useState(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    sb.from('gift_vouchers')
      .select('id,code,amount,buyer_name,recipient_name,created_at')
      .eq('source', 'app')
      .eq('paid', false)
      .order('created_at')
      .then(({ data }) => setVouchers(data || []));
  }, [pendingVouchers]);
  useEffect(() => {
    sb.from('app_settings')
      .select('value')
      .eq('key', SEEN_KEY)
      .maybeSingle()
      .then(({ data }) => {
        setSeenAt(data && data.value ? data.value : '1970-01-01T00:00:00Z');
        setLoaded(true);
      });
  }, []);
  async function markSeen() {
    const now = new Date().toISOString();
    const { error } = await sb
      .from('app_settings')
      .upsert([{ key: SEEN_KEY, value: now }], { onConflict: 'key' });
    if (error) {
      alert('No se han podido marcar como vistas: ' + error.message);
      return;
    }
    setSeenAt(now);
  }
  const wById = {};
  (workshops || []).forEach((w) => {
    wById[w.id] = w;
  });
  const newRegs = loaded
    ? (workshopRegs || [])
        .filter((r) => r.created_at && r.created_at > seenAt)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    : [];
  if (!vouchers.length && !newRegs.length) return null;
  const box = (bg, border) => ({
    background: bg,
    border: '2px solid ' + border,
    borderRadius: 14,
    padding: '12px 14px',
    marginBottom: 12,
  });
  return (
    <div>
      {vouchers.length > 0 && (
        <div style={box('#FFF3D6', 'var(--mostaza)')}>
          <div style={{ fontWeight: 800, color: 'var(--azul-oscuro)', marginBottom: 6 }}>
            {'🎁 ' +
              vouchers.length +
              ' bono' +
              (vouchers.length !== 1 ? 's' : '') +
              ' regalo por validar'}
          </div>
          {vouchers.map((v) => (
            <div key={v.id} style={{ fontSize: 13, padding: '2px 0' }}>
              <b>{v.buyer_name || '—'}</b>
              {' · ' + v.amount + ' € · para ' + (v.recipient_name || '—') + ' · '}
              <span style={{ color: 'var(--gris)' }}>{v.code}</span>
            </div>
          ))}
          <div style={{ fontSize: 12, color: 'var(--gris)', marginTop: 6 }}>
            Revisa el justificante en Otros → Bonos → Bonos regalo y pulsa «Validar y enviar bono».
          </div>
        </div>
      )}
      {newRegs.length > 0 && (
        <div style={box('#E8F3FC', '#9CCBEA')}>
          <div style={{ fontWeight: 800, color: 'var(--azul-oscuro)', marginBottom: 6 }}>
            {'🎨 ' +
              newRegs.length +
              ' nueva' +
              (newRegs.length !== 1 ? 's' : '') +
              ' inscripción' +
              (newRegs.length !== 1 ? 'es' : '') +
              ' en talleres'}
          </div>
          {newRegs.slice(0, 8).map((r) => (
            <div key={r.id} style={{ fontSize: 13, padding: '2px 0' }}>
              <b>{r.student_name}</b>
              {' → ' +
                (wById[r.workshop_id] ? wById[r.workshop_id].name : 'taller') +
                (r.status === 'uploaded'
                  ? ' · justificante subido'
                  : r.payment_method
                    ? ' · ' + r.payment_method
                    : '')}
            </div>
          ))}
          {newRegs.length > 8 && (
            <div style={{ fontSize: 12, color: 'var(--gris)' }}>
              {'…y ' + (newRegs.length - 8) + ' más'}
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
      )}
    </div>
  );
}
