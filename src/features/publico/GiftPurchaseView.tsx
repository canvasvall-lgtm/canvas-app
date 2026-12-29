import { useState } from 'react';
import { notifyCEOByEmail } from '../../core/services/email';
import { sb } from '../../core/supabase';
import { safeFileName } from '../../domain/files';
import { GIFT_TYPES } from '../../domain/gift-vouchers';
import { IBAN } from '../../domain/settings';
import { Field } from '../../shared/Field';

// Compra pública del bono (sin registro)
export function GiftPurchaseView({ onBack }) {
  const [sel, setSel] = useState(null);
  const [f, setF] = useState({
    buyer_name: '',
    buyer_email: '',
    buyer_phone: '',
    recipient_name: '',
    message: '',
    amount: '',
  });
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState('');
  const [done, setDone] = useState(null);
  const type = GIFT_TYPES.find((t) => t.id === sel);
  const amount = type ? (type.price != null ? type.price : Number(f.amount)) : 0;
  async function submit() {
    if (!type) {
      setMsg('Elige primero el bono.');
      return;
    }
    if (!f.buyer_name.trim() || !f.buyer_email.trim() || !f.recipient_name.trim()) {
      setMsg('Rellena tu nombre, tu email y para quién es el regalo.');
      return;
    }
    if (type.price == null && !(amount >= 20 && amount <= 500)) {
      setMsg('El importe libre va de 20 € a 500 €.');
      return;
    }
    if (sending) return;
    setSending(true);
    setMsg('');
    let filePath = null;
    if (file) {
      const path = 'vouchers/' + Date.now() + '-' + safeFileName(file.name);
      const { error: upErr } = await sb.storage.from('workshop_receipts').upload(path, file);
      if (upErr) {
        setSending(false);
        setMsg('❌ No se ha podido subir el justificante: ' + upErr.message);
        return;
      }
      filePath = path;
    }
    const { data, error } = await sb.rpc('create_gift_voucher', {
      p_buyer_name: f.buyer_name,
      p_buyer_email: f.buyer_email,
      p_buyer_phone: f.buyer_phone,
      p_recipient_name: f.recipient_name,
      p_message: f.message,
      p_type: type.id,
      p_amount: type.price != null ? type.price : amount,
      p_receipt_path: filePath,
    });
    setSending(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    notifyCEOByEmail(
      '🎁 Nuevo pedido de bono regalo por validar.\n\nCódigo: ' +
        data +
        '\nImporte: ' +
        (type.price != null ? type.price : amount) +
        ' €\nComprador: ' +
        f.buyer_name +
        ' (' +
        f.buyer_email +
        (f.buyer_phone ? ', ' + f.buyer_phone : '') +
        ')\nPara: ' +
        (f.recipient_name || '—') +
        '\nJustificante: ' +
        (filePath ? 'subido (míralo en la app)' : 'NO subido, lo mandará por WhatsApp') +
        '\n\nValídalo en la app: Otros → Bonos → Bonos regalo → «Validar y enviar bono».',
    );
    setDone({ code: data, hasReceipt: !!filePath });
  }
  if (done) {
    return (
      <div className="card">
        <h2 style={{ marginTop: 0, color: 'var(--azul-oscuro)' }}>¡Pedido recibido! 🎁</h2>
        <p style={{ fontSize: 14 }}>
          Tu bono es el <b>{done.code}</b>. En cuanto confirmemos el pago te llegará por email a{' '}
          <b>{f.buyer_email}</b> (revisa también el spam), listo para regalar.
        </p>
        {!done.hasReceipt && (
          <p style={{ fontSize: 14, background: '#FFF3D6', borderRadius: 10, padding: 10 }}>
            Como no has subido el justificante, envíanoslo por WhatsApp indicando el código para que
            podamos validarlo.
          </p>
        )}
        <button className="btn-ghost" style={{ width: '100%', marginTop: 10 }} onClick={onBack}>
          ← Volver al inicio
        </button>
      </div>
    );
  }
  return (
    <div>
      <div className="card">
        <h2 style={{ marginTop: 0, color: 'var(--azul-oscuro)' }}>Regala arte 🎁</h2>
        <p style={{ fontSize: 14, color: 'var(--gris)', marginTop: 0 }}>
          Un bono digital para pintar en CANVAS: sin experiencia, sin estrés y válido 12 meses. Lo
          recibes por email en cuanto confirmamos el pago.
        </p>
        {GIFT_TYPES.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setSel(t.id);
              setMsg('');
            }}
            style={{
              display: 'block',
              width: '100%',
              textAlign: 'left',
              marginBottom: 8,
              padding: '12px 14px',
              background: sel === t.id ? '#FFF3D6' : '#fff',
              border: '2px solid ' + (sel === t.id ? 'var(--mostaza)' : '#D8E3F5'),
              color: 'var(--texto)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              <b>{t.label}</b>
              <b style={{ color: 'var(--azul-oscuro)' }}>
                {t.price != null ? t.price + ' €' : 'desde 20 €'}
              </b>
            </div>
            <div style={{ fontSize: 12, color: 'var(--gris)', marginTop: 2 }}>{t.desc}</div>
          </button>
        ))}
      </div>
      {type && (
        <div className="card" style={{ marginTop: 12 }}>
          {type.price == null && (
            <Field label="Importe (€, de 20 a 500)">
              <input
                type="number"
                min={20}
                max={500}
                value={f.amount}
                onChange={(e) => setF({ ...f, amount: e.target.value })}
              />
            </Field>
          )}
          <Field label="¿Para quién es el regalo?">
            <input
              value={f.recipient_name}
              onChange={(e) => setF({ ...f, recipient_name: e.target.value })}
              placeholder="Nombre de la persona"
            />
          </Field>
          <Field label="Mensaje en el bono (opcional)">
            <textarea
              rows={3}
              maxLength={200}
              value={f.message}
              onChange={(e) => setF({ ...f, message: e.target.value })}
              placeholder="¡Feliz Navidad! Pinta, disfruta y cuéntame…"
            />
          </Field>
          <Field label="Tu nombre">
            <input
              value={f.buyer_name}
              onChange={(e) => setF({ ...f, buyer_name: e.target.value })}
            />
          </Field>
          <Field label="Tu email (aquí te enviamos el bono)">
            <input
              type="email"
              value={f.buyer_email}
              onChange={(e) => setF({ ...f, buyer_email: e.target.value })}
            />
          </Field>
          <Field label="Tu teléfono (opcional)">
            <input
              value={f.buyer_phone}
              onChange={(e) => setF({ ...f, buyer_phone: e.target.value })}
            />
          </Field>
          <div
            style={{
              background: 'var(--fondo)',
              borderRadius: 10,
              padding: 12,
              fontSize: 13,
              marginBottom: 12,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 4 }}>
              Pago por transferencia: {amount > 0 ? amount + ' €' : ''}
            </div>
            IBAN: <b>{IBAN}</b> (titular: Laura Sanz)
            <br />
            Concepto: BONO + tu nombre
          </div>
          <Field label="Justificante de la transferencia (foto o PDF)">
            <input type="file" accept="image/*,.pdf" onChange={(e) => setFile(e.target.files[0])} />
          </Field>
          {msg && (
            <p style={{ fontSize: 13, color: msg.startsWith('❌') ? 'var(--rojo)' : 'inherit' }}>
              {msg}
            </p>
          )}
          <button
            className="btn-primary"
            style={{ width: '100%' }}
            disabled={sending}
            onClick={submit}
          >
            {sending ? 'Enviando…' : 'Pedir mi bono'}
          </button>
        </div>
      )}
      <button className="btn-ghost" style={{ width: '100%', marginTop: 10 }} onClick={onBack}>
        ← Volver
      </button>
    </div>
  );
}
