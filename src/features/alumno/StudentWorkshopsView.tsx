import { useEffect, useState } from 'react';
import { alreadyInWorkshop, rememberRegistered } from '../../core/data/workshop-registrations';
import { sb } from '../../core/supabase';
import { todayISO } from '../../domain/dates';
import { safeFileName } from '../../domain/files';
import { Field } from '../../shared/Field';
import { SuccessOverlay } from '../../shared/SuccessOverlay';

export function StudentWorkshopsView({ profile }) {
  const [workshops, setWorkshops] = useState(null);
  const [registering, setRegistering] = useState(null);
  const [f, setF] = useState({
    phone: profile.phone || '',
    payment_method: 'transferencia',
    voucherCode: '',
  });
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null);
  const [msg, setMsg] = useState('');
  const [workshopsError, setWorkshopsError] = useState(null);
  useEffect(() => {
    sb.from('workshops')
      .select('*')
      .order('start_date')
      .then(({ data, error }) => {
        if (error) {
          setWorkshopsError(error.message);
          setWorkshops([]);
          return;
        }
        setWorkshops(data || []);
      });
  }, []);
  const activeWorkshops = (workshops || []).filter((w) => w.end_date >= todayISO);
  function openRegister(w) {
    setRegistering(w);
    setF({
      phone: profile.phone || '',
      payment_method: 'transferencia',
      voucherCode: '',
    });
    setFile(null);
    setMsg('');
  }
  async function submitRegistration() {
    if (!f.phone.trim()) {
      setMsg('Indica un teléfono de contacto.');
      return;
    }
    if (sending) return;
    const studentName = profile.display_name;
    setSending(true);
    setMsg('');
    if (await alreadyInWorkshop(registering.id, studentName)) {
      setSending(false);
      setMsg(
        'ℹ️ Ya hay una inscripción a este taller con ese nombre, así que no la repetimos. Si crees que es un error, escríbenos.',
      );
      return;
    }
    if (f.payment_method === 'bono') {
      const { data: vRows } = await sb.rpc('get_gift_voucher', { p_code: f.voucherCode.trim() });
      const v = vRows && vRows[0] && !vRows[0].redeemed && !vRows[0].expired ? vRows[0] : null;
      if (!v) {
        setSending(false);
        setMsg('❌ Ese código de bono no es válido o ya se ha canjeado.');
        return;
      }
      const { error } = await sb.from('workshop_registrations').insert({
        workshop_id: registering.id,
        student_name: studentName,
        phone: f.phone.trim(),
        payment_method: 'bono',
        amount: registering.total_price,
        status: 'validated',
      });
      if (error) {
        setSending(false);
        setMsg('❌ ' + error.message);
        return;
      }
      await sb.rpc('redeem_gift_voucher', { p_code: f.voucherCode.trim(), p_name: studentName });
      setSending(false);
      rememberRegistered(registering.id, studentName);
      setRegistering(null);
      setDone({
        title: '¡Inscripción confirmada!',
        text:
          'Hemos canjeado tu bono y ya tienes tu plaza en «' +
          registering.name +
          '». ¡Nos vemos en el taller! 🎨',
      });
      return;
    }
    let filePath = null;
    if (f.payment_method === 'transferencia' && file) {
      const path = `${registering.id}/${Date.now()}-${safeFileName(file.name)}`;
      const { error: upErr } = await sb.storage.from('workshop_receipts').upload(path, file);
      if (upErr) {
        setSending(false);
        setMsg('❌ ' + upErr.message);
        return;
      }
      filePath = path;
    }
    const { error } = await sb.from('workshop_registrations').insert({
      workshop_id: registering.id,
      student_name: studentName,
      phone: f.phone.trim(),
      payment_method: f.payment_method,
      amount: registering.total_price,
      status: filePath ? 'uploaded' : 'pending',
      file_path: filePath,
    });
    setSending(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    rememberRegistered(registering.id, studentName);
    setRegistering(null);
    setDone({
      title: '¡Inscripción realizada!',
      text:
        'Hemos recibido tu inscripción en «' +
        registering.name +
        '». Si has elegido transferencia o efectivo, la confirmaremos cuando recibamos el pago. ¡Nos vemos en el taller! 🎨',
    });
  }
  return (
    <div className="card">
      <h2
        style={{
          marginTop: 0,
          color: 'var(--azul-oscuro)',
        }}
      >
        Talleres y campamentos 🎨
      </h2>
      <p
        style={{
          fontSize: 13,
          color: 'var(--gris)',
          marginTop: -8,
        }}
      >
        Inscríbete directamente, sin tener que volver a escribir tus datos — ya los tenemos.
      </p>
      {workshopsError && (
        <div
          style={{
            background: '#FCE7E7',
            border: '2px solid var(--rojo)',
            borderRadius: 10,
            padding: 12,
            fontSize: 13,
            color: 'var(--rojo)',
            marginBottom: 10,
          }}
        >
          ⚠️ No se han podido cargar los talleres: {workshopsError}
        </div>
      )}
      {workshops === null && <div className="loader" />}
      {workshops && activeWorkshops.length === 0 && (
        <div className="empty">Todavía no hay talleres publicados. ¡Vuelve pronto!</div>
      )}
      {activeWorkshops.map((w) => (
        <div
          key={w.id}
          className="card"
          style={{
            marginBottom: 10,
            borderLeft: '4px solid var(--azul-claro)',
          }}
        >
          {w.poster_path && (
            <img
              src={w.poster_path}
              alt=""
              style={{
                width: '100%',
                maxHeight: 200,
                objectFit: 'cover',
                borderRadius: 8,
                marginBottom: 8,
              }}
            />
          )}
          <div
            style={{
              fontWeight: 700,
            }}
          >
            {w.name}
          </div>
          <div
            style={{
              fontSize: 13,
              color: 'var(--gris)',
            }}
          >
            {w.type === 'campamento' ? 'Campamento' : 'Taller'} · {w.start_date} → {w.end_date}
            {w.teacher && ` · ${w.teacher}`}
          </div>
          {w.total_price > 0 && (
            <div
              style={{
                fontWeight: 700,
                color: 'var(--mostaza)',
                marginTop: 4,
              }}
            >
              {w.total_price}€
            </div>
          )}
          {registering && registering.id === w.id ? (
            <div
              style={{
                marginTop: 10,
                background: 'var(--fondo)',
                borderRadius: 10,
                padding: 12,
              }}
            >
              <Field label="Apuntado/a como">
                <input value={profile.display_name} disabled />
              </Field>
              <Field label="Teléfono de contacto">
                <input
                  value={f.phone}
                  onChange={(e) =>
                    setF({
                      ...f,
                      phone: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Forma de pago">
                <select
                  value={f.payment_method}
                  onChange={(e) =>
                    setF({
                      ...f,
                      payment_method: e.target.value,
                    })
                  }
                >
                  <option value="transferencia">Transferencia</option>
                  <option value="efectivo">Efectivo</option>
                  <option value="bono">Bono regalo</option>
                </select>
              </Field>
              {f.payment_method === 'bono' && (
                <Field label="Código del bono">
                  <input
                    value={f.voucherCode}
                    onChange={(e) =>
                      setF({
                        ...f,
                        voucherCode: e.target.value,
                      })
                    }
                  />
                </Field>
              )}
              {f.payment_method === 'transferencia' && (
                <Field label="Justificante (opcional ahora, puedes subirlo luego)">
                  <input type="file" onChange={(e) => setFile(e.target.files[0])} />
                </Field>
              )}
              <div className="row">
                <button className="btn-ghost" onClick={() => setRegistering(null)}>
                  Cancelar
                </button>
                <button className="btn-primary" disabled={sending} onClick={submitRegistration}>
                  {sending ? 'Enviando…' : 'Confirmar inscripción'}
                </button>
              </div>
              {msg && (
                <div
                  style={{
                    marginTop: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    color: msg.startsWith('❌') ? 'var(--rojo)' : 'var(--verde)',
                  }}
                >
                  {msg}
                </div>
              )}
            </div>
          ) : (
            <button
              className="btn-primary"
              style={{
                marginTop: 8,
              }}
              onClick={() => openRegister(w)}
            >
              Inscribirme
            </button>
          )}
        </div>
      ))}
      {done && <SuccessOverlay title={done.title} text={done.text} onClose={() => setDone(null)} />}
    </div>
  );
}
