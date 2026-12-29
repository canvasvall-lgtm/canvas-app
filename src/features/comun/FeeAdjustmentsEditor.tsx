import { useEffect, useState } from 'react';
import { loadFeeAdjustments } from '../../core/data/fee-adjustments';
import { sb } from '../../core/supabase';
import { FEE_MONTHS_ES } from '../../domain/dates';
import { FEE_ADJ, FEE_ADJ_LISTENERS } from '../../domain/fees';

// Editor de ajustes de cuota de un mes concreto. kind="student": importe total de ese mes. kind="group": % de la cuota del grupo.
export function FeeAdjustmentsEditor({ kind, studentId, groupId, baseFee }: any) {
  const now = new Date();
  const [, setTick] = useState(0);
  useEffect(() => {
    FEE_ADJ_LISTENERS.add(setTick);
    return () => {
      FEE_ADJ_LISTENERS.delete(setTick);
    };
  }, []);
  const [y, setY] = useState(now.getFullYear());
  const [m, setM] = useState(now.getMonth() + 1);
  const [val, setVal] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const isStu = kind === 'student';
  const mine = FEE_ADJ.filter((a) =>
    isStu ? a.student_id === studentId : a.group_id === groupId,
  ).sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
  async function save() {
    setMsg('');
    const n = parseFloat(String(val).replace(',', '.'));
    if (!isFinite(n) || n < 0 || (!isStu && n > 100)) {
      setMsg(
        isStu ? 'Pon un importe válido (por ejemplo 80).' : 'Pon un porcentaje entre 0 y 100.',
      );
      return;
    }
    setBusy(true);
    const row = isStu
      ? {
          student_id: studentId,
          group_id: null,
          year: y,
          month: m,
          amount: n,
          percent: null,
          reason: reason || null,
        }
      : {
          group_id: groupId,
          student_id: null,
          year: y,
          month: m,
          percent: n,
          amount: null,
          reason: reason || null,
        };
    const q = sb
      .from('fee_adjustments')
      .select('id')
      .eq(isStu ? 'student_id' : 'group_id', isStu ? studentId : groupId)
      .eq('year', y)
      .eq('month', m);
    const { data: ex, error: e1 } = await q;
    if (e1) {
      setBusy(false);
      setMsg('No he podido guardar: ' + e1.message);
      return;
    }
    let res;
    if (ex && ex.length)
      res = await sb.from('fee_adjustments').update(row).eq('id', ex[0].id).select();
    else res = await sb.from('fee_adjustments').insert(row).select();
    setBusy(false);
    if (res.error || !res.data || !res.data.length) {
      setMsg(
        'No se ha guardado: ' +
          ((res.error && res.error.message) ||
            'la base de datos lo ha bloqueado (¿has ejecutado el SQL Paso79?)'),
      );
      return;
    }
    await loadFeeAdjustments();
    setVal('');
    setReason('');
    setMsg('✅ Guardado');
  }
  async function remove(a) {
    setBusy(true);
    const { data, error } = await sb.from('fee_adjustments').delete().eq('id', a.id).select();
    setBusy(false);
    if (error || !data || !data.length) {
      setMsg('No se ha podido quitar: ' + ((error && error.message) || 'bloqueado por permisos'));
      return;
    }
    await loadFeeAdjustments();
    setMsg('Ajuste quitado');
  }
  const preview = (() => {
    const n = parseFloat(String(val).replace(',', '.'));
    if (!isFinite(n) || isStu || baseFee == null) return null;
    return Math.round(baseFee * n) / 100;
  })();
  const inp = {
    padding: '8px 10px',
    border: '1px solid #cfd8dc',
    borderRadius: 8,
    fontSize: 14,
    fontFamily: 'inherit',
  };
  return (
    <div
      style={{
        marginTop: 14,
        padding: 12,
        background: '#fff8e1',
        border: '1px solid #f3d37a',
        borderRadius: 12,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4 }}>
        {isStu ? '💸 Cuota especial de un mes' : '💸 Cuota especial de un mes para todo el grupo'}
      </div>
      <div style={{ fontSize: 12, color: '#6b5a1e', marginBottom: 8 }}>
        {isStu
          ? 'Importe TOTAL que pagará este alumno/a ese mes (sustituye a la cuota normal). Solo para quien paga por meses.'
          : 'Porcentaje de la cuota normal que se cobra ese mes (50 = la mitad). Solo para quien paga por meses.' +
            (baseFee != null ? ' Cuota normal: ' + baseFee + ' €.' : '')}
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={m} onChange={(e) => setM(parseInt(e.target.value))} style={inp}>
          {FEE_MONTHS_ES.map((n, i) => (
            <option key={i} value={i + 1}>
              {n}
            </option>
          ))}
        </select>
        <select value={y} onChange={(e) => setY(parseInt(e.target.value))} style={inp}>
          {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((yy) => (
            <option key={yy} value={yy}>
              {yy}
            </option>
          ))}
        </select>
        <input
          value={val}
          onChange={(e) => setVal(e.target.value)}
          inputMode="decimal"
          placeholder={isStu ? '€ ej. 80' : '% ej. 50'}
          style={{ ...inp, width: 90 }}
        />
        {preview != null ? (
          <span style={{ fontSize: 12 }}>{'= ' + preview + ' € por alumno/a'}</span>
        ) : null}
      </div>
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Motivo (opcional)"
        style={{ ...inp, width: '100%', boxSizing: 'border-box', marginTop: 6 }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={save}
        style={{
          marginTop: 8,
          padding: '8px 14px',
          border: 'none',
          borderRadius: 8,
          background: '#E0A800',
          color: '#fff',
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        {busy ? 'Guardando…' : 'Guardar ajuste'}
      </button>
      {msg ? <div style={{ fontSize: 13, marginTop: 6 }}>{msg}</div> : null}
      {mine.length ? (
        <div style={{ marginTop: 10, fontSize: 13 }}>
          {mine.map((a) => (
            <div
              key={a.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 8,
                padding: '4px 0',
                borderTop: '1px dashed #e8d9a0',
              }}
            >
              <span>
                {FEE_MONTHS_ES[a.month - 1] +
                  ' ' +
                  a.year +
                  ': ' +
                  (isStu
                    ? Number(a.amount) + ' €'
                    : Number(a.percent) +
                      ' %' +
                      (baseFee != null
                        ? ' (' + Math.round(baseFee * Number(a.percent)) / 100 + ' €)'
                        : '')) +
                  (a.reason ? ' · ' + a.reason : '')}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => remove(a)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#c62828',
                  cursor: 'pointer',
                  fontWeight: 700,
                }}
              >
                Quitar
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
