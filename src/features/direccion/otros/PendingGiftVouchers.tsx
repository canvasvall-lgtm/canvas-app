import { useState } from 'react';
import { giftLink, sendGiftVoucherEmail } from '../../../core/services/gift-voucher';
import { sb } from '../../../core/supabase';
import { addMonthsISO } from '../../../domain/dates';
import { giftTypeLabel } from '../../../domain/gift-vouchers';

// Dirección: bonos de la app pendientes de validar
export function PendingGiftVouchers({ vouchers, reload }) {
  const [busy, setBusy] = useState(null);
  const pend = (vouchers || []).filter((v) => v.source === 'app' && !v.paid);
  async function viewReceipt(v) {
    const { data, error } = await sb.storage
      .from('workshop_receipts')
      .createSignedUrl(v.receipt_path, 300);
    if (error || !data) {
      alert('No se ha podido abrir el justificante.');
      return;
    }
    window.open(data.signedUrl, '_blank');
  }
  async function validate(v) {
    if (busy) return;
    if (
      !confirm('¿Validar el pago de ' + v.amount + ' € y enviar el bono a ' + v.buyer_email + '?')
    )
      return;
    setBusy(v.id);
    const exp = addMonthsISO(12);
    const { error } = await sb
      .from('gift_vouchers')
      .update({ paid: true, expires_at: exp })
      .eq('id', v.id);
    if (error) {
      setBusy(null);
      alert('No se ha podido validar: ' + error.message);
      return;
    }
    const res = await sendGiftVoucherEmail({ ...v, paid: true, expires_at: exp });
    if (res.ok)
      await sb.from('gift_vouchers').update({ sent_at: new Date().toISOString() }).eq('id', v.id);
    else
      alert(
        'Pago validado, pero el email no se ha podido enviar (' +
          res.reason +
          '). Usa «Reenviar» en la tabla o mándale este enlace: ' +
          giftLink(v.code),
      );
    setBusy(null);
    reload();
  }
  async function reject(v) {
    if (!confirm('¿Eliminar este pedido de bono sin validar?')) return;
    await sb.from('gift_vouchers').delete().eq('id', v.id);
    reload();
  }
  if (!pend.length) return null;
  return (
    <div className="card" style={{ marginBottom: 14, borderLeft: '4px solid var(--mostaza)' }}>
      <div style={{ fontWeight: 700, marginBottom: 8 }}>🎁 Pedidos por validar ({pend.length})</div>
      {pend.map((v) => (
        <div key={v.id} style={{ borderTop: '1px solid #E4ECF8', padding: '10px 0', fontSize: 14 }}>
          <div>
            <b>{v.amount} €</b> · {giftTypeLabel(v.voucher_type)} · {v.code}
          </div>
          <div style={{ color: 'var(--gris)', fontSize: 13 }}>
            Compra {v.buyer_name} ({v.buyer_email}
            {v.buyer_contact ? ' · ' + v.buyer_contact : ''}) para {v.recipient_name}
          </div>
          {v.message && <div style={{ fontSize: 13, fontStyle: 'italic' }}>«{v.message}»</div>}
          <div className="row" style={{ marginTop: 8, gap: 8 }}>
            {v.receipt_path ? (
              <button className="btn-ghost" onClick={() => viewReceipt(v)}>
                Ver justificante
              </button>
            ) : (
              <span style={{ fontSize: 12, color: 'var(--gris)', alignSelf: 'center' }}>
                Sin justificante: lo pedirá por WhatsApp
              </span>
            )}
            <button className="btn-primary" disabled={busy === v.id} onClick={() => validate(v)}>
              {busy === v.id ? 'Enviando…' : 'Validar y enviar bono'}
            </button>
            <button className="btn-ghost" onClick={() => reject(v)}>
              Eliminar
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
