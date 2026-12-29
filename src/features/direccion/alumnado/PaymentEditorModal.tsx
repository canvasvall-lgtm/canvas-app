import { useEffect, useState } from 'react';
import { sbDeleteChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { SCHOOL_MONTHS } from '../../../domain/course';
import { CM, CY, MN, todayISO } from '../../../domain/dates';

export function PaymentEditorModal({ student, onClose, onChanged }) {
  const [rows, setRows] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [savingKey, setSavingKey] = useState(null);
  const [msgs, setMsgs] = useState<any>({});
  const [profileFee, setProfileFee] = useState({
    fee: student.enrollment_fee,
    paid: student.enrollment_fee_paid,
  });
  function keyOf(m) {
    return m.year + '-' + m.month;
  }
  function draftFromRow(r) {
    if (!r) return { state: 'none', amount: '', mat: '', method: 'otro', ledger: false };
    const free =
      r.status === 'validated' && (r.amount || 0) === 0 && r.filename === 'Sin cuota (dirección)';
    if (free) return { state: 'free', amount: '', mat: '', method: 'otro', ledger: false };
    if (r.status === 'validated')
      return {
        state: 'paid',
        amount: String(r.amount ?? ''),
        mat: r.enrollment_fee_included > 0 ? String(r.enrollment_fee_included) : '',
        method: r.reported_by ? 'efectivo' : 'otro',
        ledger: false,
      };
    return {
      state: 'none',
      amount: r.amount > 0 ? String(r.amount) : '',
      mat: '',
      method: 'otro',
      ledger: false,
    };
  }
  function load() {
    sb.from('payments')
      .select('*')
      .eq('student_id', student.id)
      .then(({ data, error }) => {
        if (error) {
          setRows([]);
          setMsgs({ _all: '❌ No se han podido cargar los pagos: ' + error.message });
          return;
        }
        setRows(data || []);
        const d = {};
        SCHOOL_MONTHS.forEach((m) => {
          d[keyOf(m)] = draftFromRow(
            (data || []).find((r) => r.year === m.year && r.month === m.month),
          );
        });
        setDrafts(d);
      });
  }
  useEffect(load, [student.id]);
  function setDraft(k, patch) {
    setDrafts((d) => ({ ...d, [k]: { ...d[k], ...patch } }));
  }
  function rowFor(m) {
    return (rows || []).find((r) => r.year === m.year && r.month === m.month);
  }
  async function saveMonth(m) {
    const k = keyOf(m);
    if (savingKey) return;
    const d = drafts[k];
    const existing = rowFor(m);
    setMsgs((x) => ({ ...x, [k]: '' }));
    setSavingKey(k);
    let error = null;
    let note = '';
    if (d.state === 'none') {
      if (!existing) {
        setSavingKey(null);
        setMsgs((x) => ({ ...x, [k]: 'Ya estaba sin pago registrado.' }));
        return;
      }
      if (
        !window.confirm(
          `¿Quitar el pago registrado de ${MN[m.month]} ${m.year} y dejarlo como pendiente?`,
        )
      ) {
        setSavingKey(null);
        return;
      }
      const r = await sbDeleteChecked(sb.from('payments').delete().eq('id', existing.id));
      error = r.error;
      note = 'Mes dejado como pendiente.';
    } else if (d.state === 'free') {
      const r = await sb.from('payments').upsert(
        {
          student_id: student.id,
          year: m.year,
          month: m.month,
          status: 'validated',
          amount: 0,
          enrollment_fee_included: 0,
          validated_date: todayISO,
          upload_date: todayISO,
          filename: 'Sin cuota (dirección)',
        },
        { onConflict: 'student_id,year,month' },
      );
      error = r.error;
      note = 'Marcado: ese mes no tenía que abonar nada.';
    } else {
      const amt = parseFloat(String(d.amount).replace(',', '.'));
      const mat = d.mat === '' ? 0 : parseFloat(String(d.mat).replace(',', '.'));
      if (isNaN(amt) || amt < 0) {
        setSavingKey(null);
        setMsgs((x) => ({ ...x, [k]: '❌ Indica el importe total pagado.' }));
        return;
      }
      if (isNaN(mat) || mat < 0 || mat > amt) {
        setSavingKey(null);
        setMsgs((x) => ({ ...x, [k]: '❌ La matrícula no puede ser mayor que el importe total.' }));
        return;
      }
      const row = {
        student_id: student.id,
        year: m.year,
        month: m.month,
        status: 'validated',
        amount: amt,
        enrollment_fee_included: mat,
        validated_date: todayISO,
        upload_date: existing?.upload_date || todayISO,
        filename: existing?.file_path ? existing.filename : 'Pago manual (dirección)',
        reported_by: d.method === 'efectivo' ? 'dirección' : null,
      };
      const r = await sb.from('payments').upsert(row, { onConflict: 'student_id,year,month' });
      error = r.error;
      if (!error && mat > 0) {
        const upd: any = { enrollment_fee_paid: true };
        if (!(student.enrollment_fee > 0) && !(profileFee.fee > 0)) upd.enrollment_fee = mat;
        const pr = await sb.from('profiles').update(upd).eq('id', student.id);
        if (pr.error) error = pr.error;
        else setProfileFee({ fee: upd.enrollment_fee ?? profileFee.fee, paid: true });
      }
      if (!error && d.method === 'efectivo' && d.ledger && amt > 0) {
        const lr = await sb.from('cash_ledger').insert({
          type: 'ingreso',
          amount: amt,
          created_by: 'dirección',
          note: `${student.display_name} — ${MN[m.month]} ${m.year}${mat > 0 ? ' (incluye ' + mat + '€ de matrícula)' : ''}`,
        });
        if (lr.error) error = lr.error;
      }
      note = `Guardado: ${amt}€${mat > 0 ? ' (' + (amt - mat) + '€ de cuota + ' + mat + '€ de matrícula)' : ''}.`;
    }
    setSavingKey(null);
    if (error) {
      setMsgs((x) => ({ ...x, [k]: '❌ ' + error.message }));
      return;
    }
    setMsgs((x) => ({ ...x, [k]: '✅ ' + note }));
    onChanged && onChanged();
    load();
  }
  const stateLabel = (r) =>
    !r
      ? 'Sin pago'
      : r.status === 'validated'
        ? (r.amount || 0) === 0 && r.filename === 'Sin cuota (dirección)'
          ? 'Sin cuota'
          : 'Pagado ' + (r.amount || 0) + '€'
        : r.status === 'cash_reported'
          ? 'Efectivo sin validar'
          : r.status === 'uploaded'
            ? 'Justificante subido'
            : 'Pendiente';
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ marginTop: 0 }}>✏️ Corregir pagos — {student.display_name}</h3>
        <p style={{ fontSize: 12, color: 'var(--gris)', marginTop: -6 }}>
          Elige para cada mes si está pagado (con importe y matrícula), si no tenía que abonar nada,
          o si queda pendiente. Cada mes se guarda por separado.
        </p>
        {msgs._all && (
          <div style={{ color: 'var(--rojo)', fontSize: 13, marginBottom: 8 }}>{msgs._all}</div>
        )}
        {rows === null && <div className="loader" />}
        {rows &&
          SCHOOL_MONTHS.map((m) => {
            const k = keyOf(m);
            const d = drafts[k] || draftFromRow(null);
            const cur = rowFor(m);
            const isCurrent = m.year === CY && m.month === CM;
            return (
              <div
                key={k}
                style={{
                  padding: '10px 0',
                  borderBottom: '1px solid #EEF2F8',
                  background: isCurrent ? '#FFFBEF' : 'transparent',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <b>
                    {MN[m.month]} {m.year}
                  </b>
                  <span
                    className={
                      cur && cur.status === 'validated' ? 'badge badge-ok' : 'badge badge-warn'
                    }
                    style={{ fontSize: 10 }}
                  >
                    Ahora: {stateLabel(cur)}
                  </span>
                </div>
                <select
                  style={{ width: '100%', marginTop: 6 }}
                  value={d.state}
                  onChange={(e) => setDraft(k, { state: e.target.value })}
                >
                  <option value="none">Pendiente / sin pago registrado</option>
                  <option value="paid">Pagado</option>
                  <option value="free">No tenía que abonar nada ese mes</option>
                </select>
                {d.state === 'paid' && (
                  <div style={{ marginTop: 6 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <div className="col">
                        <label style={{ fontSize: 11, color: 'var(--gris)' }}>
                          Total pagado (€)
                        </label>
                        <input
                          type="number"
                          value={d.amount}
                          onChange={(e) => setDraft(k, { amount: e.target.value })}
                          placeholder="Ej: 50"
                        />
                      </div>
                      <div className="col">
                        <label style={{ fontSize: 11, color: 'var(--gris)' }}>
                          …de los que matrícula (€)
                        </label>
                        <input
                          type="number"
                          value={d.mat}
                          onChange={(e) => setDraft(k, { mat: e.target.value })}
                          placeholder="0"
                        />
                      </div>
                    </div>
                    <select
                      style={{ width: '100%', marginTop: 6 }}
                      value={d.method}
                      onChange={(e) => setDraft(k, { method: e.target.value })}
                    >
                      <option value="otro">Transferencia / sin especificar</option>
                      <option value="efectivo">Pagó en efectivo</option>
                    </select>
                    {d.method === 'efectivo' && (
                      <label
                        style={{
                          display: 'flex',
                          gap: 6,
                          alignItems: 'center',
                          fontSize: 12,
                          marginTop: 6,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={d.ledger}
                          onChange={(e) => setDraft(k, { ledger: e.target.checked })}
                        />
                        Sumar también ese importe a "Efectivo en caja" (solo si aún no está anotado)
                      </label>
                    )}
                  </div>
                )}
                <div className="row" style={{ marginTop: 8, alignItems: 'center', gap: 8 }}>
                  <button
                    className="btn-primary"
                    style={{ padding: '5px 12px', fontSize: 12 }}
                    disabled={!!savingKey}
                    onClick={() => saveMonth(m)}
                  >
                    {savingKey === k ? 'Guardando…' : 'Guardar este mes'}
                  </button>
                  {msgs[k] && (
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: msgs[k].startsWith('❌') ? 'var(--rojo)' : 'var(--verde)',
                      }}
                    >
                      {msgs[k]}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        <button className="btn-ghost" style={{ width: '100%', marginTop: 12 }} onClick={onClose}>
          Cerrar
        </button>
      </div>
    </div>
  );
}
