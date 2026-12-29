import * as React from 'react';
import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';
import { DNF } from '../../domain/dates';
import { BONO_PRICES } from '../../domain/fees';
import { safeFileName } from '../../domain/files';
import { COURSE_END, IBAN } from '../../domain/settings';
import { Field } from '../../shared/Field';

export function BuyBonoView({ profile, group, onRemoveFixedClass }) {
  const [myPasses, setMyPasses] = useState([]);
  const [buying, setBuying] = useState(false);
  const [passType, setPassType] = useState('bono5');
  const [payMethod, setPayMethod] = useState('transferencia');
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState('');
  function load() {
    sb.from('flex_passes')
      .select('*')
      .eq('student_id', profile.id)
      .order('created_at', {
        ascending: false,
      })
      .then(({ data }) => setMyPasses(data || []));
  }
  useEffect(load, []);
  const hasPending = myPasses.some((p) => p.status !== 'validated');
  async function submitPurchase() {
    setSending(true);
    setMsg('');
    const info = BONO_PRICES[passType];
    let filePath = null;
    if (payMethod === 'transferencia' && file) {
      const path = `${profile.id}/${Date.now()}-bono-${safeFileName(file.name)}`;
      const { error: upErr } = await sb.storage.from('receipts').upload(path, file);
      if (upErr) {
        setSending(false);
        setMsg('❌ ' + upErr.message);
        return;
      }
      filePath = path;
    }
    const { error } = await sb.from('flex_passes').insert({
      student_id: profile.id,
      pass_type: passType,
      total_sessions: info.sessions,
      valid_until: COURSE_END,
      price_paid: info.price,
      payment_method: payMethod,
      file_path: filePath,
      status: filePath ? 'uploaded' : 'pending',
    });
    setSending(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setMsg('✅ ¡Solicitud registrada! En cuanto dirección confirme tu pago, podrás usar tu bono.');
    setBuying(false);
    setFile(null);
    load();
  }
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
      }}
    >
      <h3
        style={{
          marginTop: 0,
        }}
      >
        🎟️ Bonos de clases
      </h3>
      {group && myPasses.some((p) => p.status === 'validated') && (
        <div
          style={{
            background: '#E8F0FA',
            border: '2px solid var(--azul-oscuro)',
            borderRadius: 10,
            padding: 12,
            marginBottom: 12,
            fontSize: 13,
            color: 'var(--azul-oscuro)',
          }}
        >
          <b>📋 Estás de alta en 2 formatos a la vez:</b>
          <div style={{ marginTop: 4 }}>
            1) Clase fija: <b>{group.name}</b> ({DNF[group.day - 1]} {group.time_start}) — se paga
            aparte, con su cuota mensual normal.
          </div>
          <div style={{ marginTop: 2 }}>
            2) Bono de clases — se paga aparte, como ya hiciste al comprarlo.
          </div>
          <div style={{ marginTop: 6, fontSize: 12 }}>
            Si solo quieres una de las dos cosas, puedes dejar la clase fija aquí:{' '}
            <button
              className="btn-ghost"
              style={{ padding: '3px 8px', fontSize: 11, marginLeft: 4 }}
              onClick={onRemoveFixedClass}
            >
              Quitar mi clase fija
            </button>
          </div>
        </div>
      )}
      {group && !myPasses.some((p) => p.status === 'validated') && (
        <div
          style={{
            background: '#FFF3D6',
            border: '2px solid var(--mostaza)',
            borderRadius: 10,
            padding: 12,
            marginBottom: 12,
            fontSize: 13,
            color: '#6a4b00',
          }}
        >
          ⚠️ Ahora mismo sigues teniendo tu clase fija de <b>{group.name}</b> ({DNF[group.day - 1]}{' '}
          {group.time_start}). Si compras un bono además de tu clase fija, pagarás las dos cosas por
          separado — si prefieres usar solo el bono, deja tu clase fija:{' '}
          <button
            className="btn-ghost"
            style={{ padding: '3px 8px', fontSize: 11, marginLeft: 4 }}
            onClick={onRemoveFixedClass}
          >
            Quitar mi clase fija
          </button>
        </div>
      )}
      {myPasses.map((p) => (
        <div
          key={p.id}
          style={{
            padding: '8px 0',
            borderBottom: '1px solid #EEF2F8',
            fontSize: 13,
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>
            {p.pass_type === 'bono5' ? 'Bono 5 sesiones' : 'Bono 10 sesiones'} — {p.sessions_used}/
            {p.total_sessions} usadas · caduca {p.valid_until}
          </span>
          {p.status === 'validated' ? (
            <span className="badge badge-ok">Activo</span>
          ) : p.status === 'uploaded' ? (
            <span className="badge badge-warn">Pendiente de validar</span>
          ) : (
            <span className="badge badge-bad">Pendiente de pago</span>
          )}
        </div>
      ))}
      {!buying ? (
        <button
          className="btn-ghost"
          style={{
            marginTop: 10,
          }}
          disabled={hasPending}
          onClick={() => setBuying(true)}
        >
          {hasPending ? 'Ya tienes un bono en proceso' : '+ Comprar un bono'}
        </button>
      ) : (
        <div
          style={{
            marginTop: 10,
            background: 'var(--fondo)',
            borderRadius: 10,
            padding: 12,
          }}
        >
          <Field label="Tipo de bono">
            <select value={passType} onChange={(e) => setPassType(e.target.value)}>
              <option value="bono5">Bono 5 sesiones ({BONO_PRICES.bono5.price}€)</option>
              <option value="bono10">Bono 10 sesiones ({BONO_PRICES.bono10.price}€)</option>
            </select>
          </Field>
          <Field label="Forma de pago">
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
              <option value="transferencia">Transferencia (subo justificante)</option>
              <option value="efectivo">Efectivo (pago en la academia)</option>
            </select>
          </Field>
          {payMethod === 'transferencia' && (
            <React.Fragment>
              <p
                style={{
                  fontSize: 13,
                }}
              >
                IBAN: <b>{IBAN}</b> (titular: Laura Sanz) — concepto: bono + tu nombre completo.
              </p>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setFile(e.target.files[0])}
              />
            </React.Fragment>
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
            <button
              className="btn-ghost"
              onClick={() => {
                setBuying(false);
                setMsg('');
              }}
            >
              Cancelar
            </button>
            <button className="btn-primary" disabled={sending} onClick={submitPurchase}>
              {sending ? 'Guardando…' : 'Confirmar compra'}
            </button>
          </div>
        </div>
      )}
      {msg && !buying && (
        <p
          style={{
            fontSize: 13,
            marginTop: 8,
          }}
        >
          {msg}
        </p>
      )}
    </div>
  );
}
