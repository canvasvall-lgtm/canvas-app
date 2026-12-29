import * as React from 'react';
import { useEffect, useState } from 'react';
import { alreadyInWorkshop, rememberRegistered } from '../../core/data/workshop-registrations';
import { sb } from '../../core/supabase';
import { todayISO } from '../../domain/dates';
import { safeFileName } from '../../domain/files';
import { IBAN } from '../../domain/settings';
import { Field } from '../../shared/Field';
import { SuccessOverlay } from '../../shared/SuccessOverlay';

// ===================== FIN BONOS REGALO =====================
export function PublicWorkshopsView({ onBack }) {
  const [workshops, setWorkshops] = useState(null);
  const [registering, setRegistering] = useState(null);
  const [f, setF] = useState({
    student_name: '',
    phone: '',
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
      student_name: '',
      phone: '',
      payment_method: 'transferencia',
      voucherCode: '',
    });
    setFile(null);
    setMsg('');
  }
  async function submitRegistration() {
    if (!f.student_name.trim() || !f.phone.trim()) {
      setMsg('Indica nombre y teléfono.');
      return;
    }
    if (sending) return;
    setSending(true);
    setMsg('');
    if (await alreadyInWorkshop(registering.id, f.student_name)) {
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
        student_name: f.student_name.trim(),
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
      await sb.rpc('redeem_gift_voucher', {
        p_code: f.voucherCode.trim(),
        p_name: f.student_name.trim(),
      });
      setSending(false);
      rememberRegistered(registering.id, f.student_name);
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
      student_name: f.student_name.trim(),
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
    rememberRegistered(registering.id, f.student_name);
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
                fontSize: 13,
                marginTop: 4,
              }}
            >
              Precio: <b>{w.total_price}€</b>
            </div>
          )}
          <button
            className="btn-primary"
            style={{
              marginTop: 8,
            }}
            onClick={() => openRegister(w)}
          >
            Inscribirme
          </button>
        </div>
      ))}
      <button
        className="btn-ghost"
        style={{
          width: '100%',
          marginTop: 10,
        }}
        onClick={onBack}
      >
        ← Volver
      </button>
      {registering && (
        <div className="modal-bg" onClick={() => setRegistering(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3
              style={{
                marginTop: 0,
              }}
            >
              Inscribirme: {registering.name}
            </h3>
            <Field label="Nombre completo del alumno/a">
              <input
                value={f.student_name}
                onChange={(e) =>
                  setF({
                    ...f,
                    student_name: e.target.value,
                  })
                }
              />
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
            {registering.total_price > 0 && (
              <p
                style={{
                  fontSize: 14,
                }}
              >
                Precio: <b>{registering.total_price}€</b>
              </p>
            )}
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
                <option value="transferencia">Transferencia (subo justificante)</option>
                <option value="efectivo">Efectivo (pago en la academia)</option>
                <option value="groupon">Cupón Groupon</option>
                <option value="offerplan">Cupón Offerplan</option>
                <option value="bono">Tengo un bono regalo</option>
              </select>
            </Field>
            {f.payment_method === 'transferencia' && (
              <React.Fragment>
                <p
                  style={{
                    fontSize: 13,
                  }}
                >
                  IBAN: <b>{IBAN}</b> (titular: Laura Sanz) — concepto: nombre del taller + tu
                  nombre completo.
                </p>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setFile(e.target.files[0])}
                />
              </React.Fragment>
            )}
            {f.payment_method === 'bono' && (
              <Field label="Código del bono regalo">
                <input
                  value={f.voucherCode}
                  onChange={(e) =>
                    setF({
                      ...f,
                      voucherCode: e.target.value,
                    })
                  }
                  placeholder="CANVAS-1234"
                />
              </Field>
            )}
            {msg && (
              <p
                style={{
                  fontSize: 13,
                  marginTop: 8,
                }}
              >
                {msg}
              </p>
            )}
            <div
              className="row"
              style={{
                marginTop: 10,
              }}
            >
              <button className="btn-ghost" onClick={() => setRegistering(null)}>
                Cancelar
              </button>
              <button className="btn-primary" disabled={sending} onClick={submitRegistration}>
                {sending ? 'Guardando…' : 'Confirmar inscripción'}
              </button>
            </div>
          </div>
        </div>
      )}
      {done && <SuccessOverlay title={done.title} text={done.text} onClose={() => setDone(null)} />}
    </div>
  );
}
