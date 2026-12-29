import { useEffect, useState } from 'react';
import { resendGiftVoucher } from '../../../core/services/gift-voucher';
import { sb } from '../../../core/supabase';
import { Field } from '../../../shared/Field';
import { PendingGiftVouchers } from './PendingGiftVouchers';
import { StudentBonosView } from './StudentBonosView';

export function VouchersView() {
  const [subtab, setSubtab] = useState('alumnas');
  const [vouchers, setVouchers] = useState([]);
  const [savingVoucher, setSavingVoucher] = useState(false);
  const [editing, setEditing] = useState(null);
  function load() {
    sb.from('gift_vouchers')
      .select('*')
      .order('created_at', {
        ascending: false,
      })
      .then(({ data }) => setVouchers(data || []));
  }
  useEffect(load, []);
  async function save(v) {
    if (savingVoucher) return;
    setSavingVoucher(true);
    const { error } = v.id
      ? await sb.from('gift_vouchers').update(v).eq('id', v.id)
      : await sb.from('gift_vouchers').insert(v);
    setSavingVoucher(false);
    if (error) {
      alert('No se ha podido guardar: ' + error.message);
      return;
    }
    setEditing(null);
    load();
  }
  return (
    <div>
      <div
        className="tabs"
        style={{
          marginBottom: 14,
        }}
      >
        <div
          className={'tab ' + (subtab === 'alumnas' ? 'active' : '')}
          onClick={() => setSubtab('alumnas')}
        >
          Bonos de alumnas
        </div>
        <div
          className={'tab ' + (subtab === 'regalo' ? 'active' : '')}
          onClick={() => setSubtab('regalo')}
        >
          Bonos regalo
        </div>
      </div>
      {subtab === 'alumnas' && <StudentBonosView />}
      {subtab === 'regalo' && (
        <div>
          <PendingGiftVouchers vouchers={vouchers} reload={load} />
          <button
            className="btn-primary"
            style={{
              marginBottom: 12,
            }}
            onClick={() =>
              setEditing({
                code: 'CANVAS-' + Math.floor(1000 + Math.random() * 9000),
                buyer_name: '',
                buyer_contact: '',
                amount: 30,
                paid: false,
                redeemed: false,
              })
            }
          >
            + Nuevo bono
          </button>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Comprador</th>
                  <th>Importe</th>
                  <th>Pagado</th>
                  <th>Canjeado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {vouchers.map((v) => (
                  <tr key={v.id}>
                    <td>{v.code}</td>
                    <td>{v.buyer_name}</td>
                    <td>{v.amount}€</td>
                    <td>
                      {v.paid ? (
                        <span className="badge badge-ok">Sí</span>
                      ) : (
                        <span className="badge badge-bad">No</span>
                      )}
                    </td>
                    <td>
                      {v.redeemed ? (
                        <span className="badge badge-ok">Sí</span>
                      ) : (
                        <span className="badge badge-warn">No</span>
                      )}
                    </td>
                    <td>
                      <button className="btn-ghost" onClick={() => setEditing(v)}>
                        Editar
                      </button>
                      {v.source === 'app' && v.paid && (
                        <button
                          className="btn-ghost"
                          style={{
                            marginLeft: 6,
                          }}
                          onClick={() => resendGiftVoucher(v, load)}
                        >
                          Reenviar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {editing && (
            <div className="modal-bg" onClick={() => setEditing(null)}>
              <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h3
                  style={{
                    marginTop: 0,
                  }}
                >
                  Bono regalo
                </h3>
                <Field label="Código">
                  <input
                    value={editing.code}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        code: e.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Comprador">
                  <input
                    value={editing.buyer_name}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        buyer_name: e.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Contacto">
                  <input
                    value={editing.buyer_contact || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        buyer_contact: e.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Importe (€)">
                  <input
                    type="number"
                    value={editing.amount}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        amount: parseFloat(e.target.value),
                      })
                    }
                  />
                </Field>
                <label
                  style={{
                    display: 'block',
                    marginBottom: 8,
                  }}
                >
                  <input
                    type="checkbox"
                    style={{
                      width: 'auto',
                    }}
                    checked={editing.paid}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        paid: e.target.checked,
                      })
                    }
                  />{' '}
                  Pagado
                </label>
                <label
                  style={{
                    display: 'block',
                    marginBottom: 8,
                  }}
                >
                  <input
                    type="checkbox"
                    style={{
                      width: 'auto',
                    }}
                    checked={editing.redeemed}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        redeemed: e.target.checked,
                      })
                    }
                  />{' '}
                  Canjeado
                </label>
                <div className="row">
                  <button className="btn-ghost" onClick={() => setEditing(null)}>
                    Cancelar
                  </button>
                  <button
                    className="btn-primary"
                    disabled={savingVoucher}
                    onClick={() => save(editing)}
                  >
                    {savingVoucher ? 'Guardando…' : 'Guardar'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
