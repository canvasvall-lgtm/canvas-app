import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { sb } from '../../core/supabase';
import { safeFileName } from '../../domain/files';
import { IBAN } from '../../domain/settings';
import { Field } from '../../shared/Field';

export function MaterialsShopStudentView({ profile, myClassNames }) {
  const [materials, setMaterials] = useState([]);
  const [supplyList, setSupplyList] = useState([]);
  const [orders, setOrders] = useState([]);
  const [ordering, setOrdering] = useState(null);
  const [qty, setQty] = useState(1);
  const [payMethod, setPayMethod] = useState('transferencia');
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState('');
  const [sending, setSending] = useState(false);
  function load() {
    sb.from('materials')
      .select('*')
      .eq('active', true)
      .order('category')
      .then(({ data }) => setMaterials(data || []));
    sb.from('class_supply_list')
      .select('*')
      .then(({ data }) => setSupplyList(data || []));
    sb.from('material_orders')
      .select('*')
      .eq('student_id', profile.id)
      .order('created_at', {
        ascending: false,
      })
      .then(({ data }) => setOrders(data || []));
  }
  useEffect(load, []);
  function photoUrl(path) {
    if (!path) return null;
    return sb.storage.from('materials').getPublicUrl(path).data.publicUrl;
  }
  const myNeeds = supplyList.filter((i) => myClassNames.includes(i.class_name));
  const byCategory = useMemo(() => {
    const map = {};
    materials.forEach((m) => {
      (map[m.category] = map[m.category] || []).push(m);
    });
    return Object.entries(map);
  }, [materials]);
  async function submitOrder() {
    if (!ordering) return;
    setSending(true);
    setMsg('');
    const total = Math.round(ordering.price * qty * 100) / 100;
    let filePath = null;
    if (payMethod === 'transferencia' && file) {
      const path = `${profile.id}/${Date.now()}-${safeFileName(file.name)}`;
      const { error: upErr } = await sb.storage.from('receipts').upload(path, file);
      if (upErr) {
        setSending(false);
        setMsg('❌ ' + upErr.message);
        return;
      }
      filePath = path;
    }
    const { error } = await sb.from('material_orders').insert({
      student_id: profile.id,
      material_id: ordering.id,
      quantity: qty,
      total_price: total,
      payment_method: payMethod,
      status: filePath ? 'uploaded' : 'pending',
      file_path: filePath,
    });
    setSending(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setMsg('✅ ¡Pedido reservado!');
    setOrdering(null);
    setFile(null);
    setQty(1);
    load();
  }
  return (
    <div>
      {myNeeds.length > 0 && (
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
            🎒 Qué necesitas para tu clase
          </h3>
          {myNeeds.map((it) => (
            <div
              key={it.id}
              style={{
                padding: '6px 0',
                borderBottom: '1px solid #EEF2F8',
                fontSize: 13,
              }}
            >
              {it.item_name}{' '}
              {it.provided_by_academy ? (
                <span className="badge badge-ok">Lo puedes pedir aquí</span>
              ) : (
                <span className="badge badge-warn">Cómpralo por tu cuenta</span>
              )}
              {it.notes && (
                <div
                  style={{
                    color: 'var(--gris)',
                    fontSize: 12,
                  }}
                >
                  {it.notes}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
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
          🛍️ Material disponible en la academia
        </h3>
        {byCategory.length === 0 && <div className="empty">Todavía no hay material publicado.</div>}
        {byCategory.map(([cat, items]) => (
          <div
            key={cat}
            style={{
              marginBottom: 12,
            }}
          >
            <div
              style={{
                fontWeight: 700,
                color: 'var(--azul-oscuro)',
                marginBottom: 6,
              }}
            >
              {cat}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill,minmax(140px,1fr))',
                gap: 10,
              }}
            >
              {(items as any).map((m) => (
                <div
                  key={m.id}
                  className="card"
                  style={{
                    padding: 10,
                  }}
                >
                  {photoUrl(m.photo_path) ? (
                    <img
                      src={photoUrl(m.photo_path)}
                      style={{
                        width: '100%',
                        height: 80,
                        borderRadius: 8,
                        objectFit: 'cover',
                        marginBottom: 6,
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        height: 80,
                        borderRadius: 8,
                        background: 'var(--fondo)',
                        marginBottom: 6,
                      }}
                    />
                  )}
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 13,
                    }}
                  >
                    {m.brand ? `${m.brand} ` : ''}
                    {m.name}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--gris)',
                    }}
                  >
                    {m.format}
                  </div>
                  <div
                    style={{
                      fontWeight: 700,
                      color: 'var(--azul-oscuro)',
                      marginTop: 4,
                    }}
                  >
                    {m.price}€
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: m.stock > 0 ? 'var(--verde)' : 'var(--rojo)',
                    }}
                  >
                    {m.stock > 0 ? `${m.stock} disponibles` : 'Sin stock'}
                  </div>
                  <button
                    className="btn-primary"
                    style={{
                      width: '100%',
                      marginTop: 6,
                      fontSize: 12,
                      padding: '6px',
                    }}
                    disabled={m.stock <= 0}
                    onClick={() => {
                      setOrdering(m);
                      setQty(1);
                      setPayMethod('transferencia');
                      setFile(null);
                      setMsg('');
                    }}
                  >
                    Reservar
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {orders.length > 0 && (
        <div className="card">
          <h3
            style={{
              marginTop: 0,
            }}
          >
            Mis pedidos
          </h3>
          {orders.map((o) => {
            const mat = materials.find((m) => m.id === o.material_id);
            return (
              <div
                key={o.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '6px 0',
                  borderBottom: '1px solid #EEF2F8',
                  fontSize: 13,
                }}
              >
                <span>
                  {mat?.name || 'Material'} x{o.quantity} — {o.total_price}€
                </span>
                <span>
                  {o.status === 'validated' ? (
                    <span className="badge badge-ok">Validado</span>
                  ) : o.status === 'uploaded' ? (
                    <span className="badge badge-warn">Justif. subido</span>
                  ) : o.status === 'delivered' ? (
                    <span className="badge badge-ok">Entregado</span>
                  ) : (
                    <span className="badge badge-bad">Pendiente</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}
      {ordering && (
        <div className="modal-bg" onClick={() => setOrdering(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3
              style={{
                marginTop: 0,
              }}
            >
              Reservar: {ordering.name}
            </h3>
            <Field label="Cantidad">
              <input
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))}
              />
            </Field>
            <p
              style={{
                fontSize: 14,
              }}
            >
              Total: <b>{Math.round(ordering.price * qty * 100) / 100}€</b>
            </p>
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
                  IBAN: <b>{IBAN}</b> (titular: Laura Sanz) — concepto: material + tu nombre
                  completo.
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
              <button className="btn-ghost" onClick={() => setOrdering(null)}>
                Cancelar
              </button>
              <button className="btn-primary" disabled={sending} onClick={submitOrder}>
                {sending ? 'Guardando…' : 'Confirmar reserva'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
