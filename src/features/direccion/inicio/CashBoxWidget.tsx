import { useEffect, useState } from 'react';
import { sbDeleteChecked, sbUpdateChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { Field } from '../../../shared/Field';
import { ManualCashPaymentModal } from './ManualCashPaymentModal';

export function CashBoxWidget() {
  const [ledger, setLedger] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [addingManual, setAddingManual] = useState(false);
  const [manualOk, setManualOk] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  function load() {
    sb.from('cash_ledger')
      .select('*')
      .order('created_at', {
        ascending: false,
      })
      .then(({ data }) => setLedger(data || []));
  }
  useEffect(load, []);
  const balance = ledger.reduce((s, e) => s + (e.type === 'ingreso' ? e.amount : -e.amount), 0);
  async function withdraw() {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      setMsg('Indica un importe válido.');
      return;
    }
    if (amt > balance) {
      if (
        !window.confirm(
          `Estás retirando ${amt}€ pero el saldo actual es ${Math.round(balance * 100) / 100}€ — ¿seguro?`,
        )
      )
        return;
    }
    setSaving(true);
    setMsg('');
    const { error } = await sb.from('cash_ledger').insert({
      type: 'retirada',
      amount: amt,
      note: note || null,
      created_by: 'dirección',
    });
    setSaving(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setAmount('');
    setNote('');
    setWithdrawing(false);
    load();
  }
  function startEdit(e) {
    setEditingId(e.id);
    setEditAmount(String(e.amount));
    setEditNote(e.note || '');
  }
  async function saveEdit(id) {
    const amt = parseFloat(editAmount);
    if (!amt || amt <= 0) {
      alert('Indica un importe válido.');
      return;
    }
    if (
      !(await sbUpdateChecked(
        sb
          .from('cash_ledger')
          .update({
            amount: amt,
            note: editNote || null,
          })
          .eq('id', id),
        'guardar el movimiento',
      ))
    )
      return;
    setEditingId(null);
    load();
  }
  async function removeEntry(e) {
    if (
      !window.confirm(
        `¿Borrar este movimiento (${e.type === 'ingreso' ? '+' : '-'}${e.amount}€ — ${e.note || 'sin nota'})? No se puede deshacer.`,
      )
    )
      return;
    const { error } = await sbDeleteChecked(sb.from('cash_ledger').delete().eq('id', e.id));
    if (error) {
      alert('No se ha podido borrar: ' + error.message);
      return;
    }
    load();
  }
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
        borderLeft: '4px solid var(--mostaza)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div>
          <h4
            style={{
              margin: 0,
            }}
          >
            💶 Efectivo en caja
          </h4>
          <div
            style={{
              fontSize: 28,
              fontWeight: 800,
              color: 'var(--azul-oscuro)',
            }}
          >
            {Math.round(balance * 100) / 100}€
          </div>
        </div>
        <div
          className="row"
          style={{
            gap: 6,
          }}
        >
          <button
            className="btn-ghost"
            style={{
              padding: '6px 12px',
              fontSize: 12,
            }}
            onClick={() => setShowHistory((s) => !s)}
          >
            {showHistory ? 'Ocultar' : 'Ver'} historial
          </button>
          <button
            className="btn-primary"
            style={{
              padding: '6px 12px',
              fontSize: 12,
            }}
            onClick={() => setWithdrawing(true)}
          >
            Registrar retirada
          </button>
          <button
            className="btn-primary"
            style={{
              padding: '6px 12px',
              fontSize: 12,
            }}
            onClick={() => {
              setManualOk('');
              setAddingManual(true);
            }}
          >
            ➕ Registrar cobro
          </button>
        </div>
      </div>
      {manualOk && (
        <div
          style={{
            marginTop: 10,
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--verde)',
            background: '#E4F7EC',
            borderRadius: 8,
            padding: '8px 10px',
          }}
        >
          {manualOk}
        </div>
      )}
      {addingManual && (
        <ManualCashPaymentModal
          onClose={() => setAddingManual(false)}
          onSaved={(m) => {
            setAddingManual(false);
            setManualOk(m);
            load();
          }}
        />
      )}
      {withdrawing && (
        <div
          style={{
            marginTop: 12,
            background: 'var(--fondo)',
            borderRadius: 10,
            padding: 12,
          }}
        >
          <Field label="Importe que retiras (€)">
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Saldo actual: ${Math.round(balance * 100) / 100}€`}
            />
          </Field>
          <Field label="Nota (opcional)">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej: retirada para banco"
            />
          </Field>
          {msg && (
            <p
              style={{
                fontSize: 13,
                color: 'var(--rojo)',
              }}
            >
              {msg}
            </p>
          )}
          <div className="row">
            <button
              className="btn-ghost"
              onClick={() => {
                setWithdrawing(false);
                setMsg('');
              }}
            >
              Cancelar
            </button>
            <button className="btn-primary" disabled={saving} onClick={withdraw}>
              {saving ? 'Guardando…' : 'Confirmar retirada'}
            </button>
          </div>
        </div>
      )}
      {showHistory && (
        <div
          style={{
            marginTop: 12,
            maxHeight: 340,
            overflowY: 'auto',
          }}
        >
          {ledger.length === 0 && <div className="empty">Sin movimientos todavía.</div>}
          {ledger.map((e) => (
            <div
              key={e.id}
              style={{
                padding: '6px 0',
                borderBottom: '1px solid #EEF2F8',
                fontSize: 13,
              }}
            >
              {editingId === e.id ? (
                <div
                  style={{
                    background: 'var(--fondo)',
                    borderRadius: 8,
                    padding: 8,
                  }}
                >
                  <div
                    className="row"
                    style={{
                      gap: 6,
                      marginBottom: 6,
                    }}
                  >
                    <input
                      type="number"
                      style={{
                        width: 90,
                      }}
                      value={editAmount}
                      onChange={(ev) => setEditAmount(ev.target.value)}
                    />
                    <input
                      style={{
                        flex: 1,
                      }}
                      value={editNote}
                      onChange={(ev) => setEditNote(ev.target.value)}
                      placeholder="Nota"
                    />
                  </div>
                  <div
                    className="row"
                    style={{
                      gap: 6,
                    }}
                  >
                    <button
                      className="btn-ghost"
                      style={{
                        padding: '3px 8px',
                        fontSize: 11,
                      }}
                      onClick={() => setEditingId(null)}
                    >
                      Cancelar
                    </button>
                    <button
                      className="btn-primary"
                      style={{
                        padding: '3px 8px',
                        fontSize: 11,
                      }}
                      onClick={() => saveEdit(e.id)}
                    >
                      Guardar
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span>
                    {e.type === 'ingreso' ? '➕' : '➖'}{' '}
                    {e.note || (e.type === 'ingreso' ? 'Pago en efectivo' : 'Retirada')}{' '}
                    {e.created_by && (
                      <span
                        style={{
                          color: 'var(--gris)',
                        }}
                      >
                        · {e.created_by}
                      </span>
                    )}
                  </span>
                  <span
                    className="row"
                    style={{
                      gap: 6,
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 700,
                        color: e.type === 'ingreso' ? 'var(--verde)' : 'var(--rojo)',
                      }}
                    >
                      {e.type === 'ingreso' ? '+' : '-'}
                      {e.amount}€
                    </span>
                    <button
                      className="btn-ghost"
                      style={{
                        padding: '2px 6px',
                        fontSize: 10,
                      }}
                      onClick={() => startEdit(e)}
                    >
                      Editar
                    </button>
                    <button
                      className="btn-ghost"
                      style={{
                        padding: '2px 6px',
                        fontSize: 10,
                        color: 'var(--rojo)',
                      }}
                      onClick={() => removeEntry(e)}
                    >
                      Borrar
                    </button>
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
