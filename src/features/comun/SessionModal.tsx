import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';
import { CM, CY, MN, todayISO } from '../../domain/dates';
import {
  computeDueMonth,
  computePlanTotal,
  computeTotalFee,
  groupFeeIn,
  monthsForPlan,
  ownFeeOf,
  studentFeeOverride,
} from '../../domain/fees';
import { dayAttendees } from '../../domain/groups';

export function SessionModal({
  group,
  date,
  groups,
  profiles,
  extraEnrollments,
  familyMembers,
  payments,
  teacherName,
  onClose,
}) {
  const [allBookings, setAllBookings] = useState([]);
  const [allCancellations, setAllCancellations] = useState([]);
  const [allFamilyCancellations, setAllFamilyCancellations] = useState([]);
  // Estado de pago del mes en curso de TODO el alumnado (solo el estado, sin importes).
  // undefined = cargando · null = no disponible (en ese caso no avisamos de deudas, para no dar avisos falsos)
  const [monthStatus, setMonthStatus] = useState(undefined);
  useEffect(() => {
    sb.rpc('teacher_payment_status', { p_year: CY, p_month: CM }).then(({ data, error }) => {
      if (error || !Array.isArray(data)) {
        setMonthStatus(null);
        return;
      }
      setMonthStatus(new Map(data.map((r) => [r.student_id, r.status])));
    });
  }, []);
  function paidThisMonth(p) {
    if (!p) return false;
    const PAID = ['validated', 'cash_reported', 'uploaded'];
    if (monthStatus instanceof Map && PAID.includes(monthStatus.get(p.id))) return true;
    const row = (payments || []).find(
      (pp) => pp.student_id === p.id && pp.year === CY && pp.month === CM,
    );
    return !!(row && PAID.includes(row.status));
  }
  useEffect(() => {
    sb.from('session_bookings')
      .select('*')
      .eq('group_id', group.id)
      .eq('session_date', date)
      .is('cancelled_at', null)
      .then(({ data }) => setAllBookings(data || []));
    sb.from('session_cancellations')
      .select('*')
      .eq('group_id', group.id)
      .eq('session_date', date)
      .then(({ data }) => setAllCancellations(data || []));
    sb.from('family_session_cancellations')
      .select('*')
      .eq('group_id', group.id)
      .eq('session_date', date)
      .then(({ data }) => setAllFamilyCancellations(data || []));
  }, []);
  const attendees = dayAttendees(group, date, {
    profiles,
    extraEnrollments,
    familyMembers,
    allBookings,
    allCancellations,
    allFamilyCancellations,
  });
  const roster = attendees.map((a) => a.name);
  function attendeeType(name) {
    return attendees.find((a) => a.name === name)?.type || 'fija';
  }
  const [status, setStatus] = useState({});
  const [cash, setCash] = useState({});
  const [cashAmount, setCashAmount] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  function studentProfileFor(name) {
    return (profiles || []).find((p) => p.display_name === name) || null;
  }
  useEffect(() => {
    sb.from('attendance')
      .select('*')
      .eq('group_id', group.id)
      .eq('session_date', date)
      .then(({ data }) => {
        const s = {};
        (data || []).forEach((r) => (s[r.student_name] = r.status));
        setStatus(s);
      });
  }, []);
  function cashPendingInfo(p) {
    if (!p) return null;
    const paymentsOf = (payments || []).filter((pp) => pp.student_id === p.id);
    const due = computeDueMonth(p, paymentsOf);
    if (!due) return null;
    if (due.year === CY && due.month === CM && paidThisMonth(p)) return null;
    const existing = paymentsOf.find((pp) => pp.year === due.year && pp.month === due.month);
    if (existing && (existing.status === 'validated' || existing.status === 'cash_reported'))
      return null;
    return due;
  }
  function realFeeFor(p, asOfYear, asOfMonth) {
    const asOfKey = asOfYear * 12 + asOfMonth;
    function hasStarted(g2) {
      if (!g2 || !g2.start_date) return true;
      const startKey =
        parseInt(g2.start_date.slice(0, 4)) * 12 + parseInt(g2.start_date.slice(5, 7));
      return startKey <= asOfKey;
    }
    const mon = (p.payment_type || 'monthly') === 'monthly';
    const af = (fee, gid) => (mon ? groupFeeIn(fee, gid, asOfYear, asOfMonth) : fee || 0);
    const extraClasses = (extraEnrollments || [])
      .filter((e) => e.student_id === p.id)
      .map((e) => (groups || []).find((g2) => g2.id === e.group_id))
      .filter(hasStarted)
      .reduce((s, g2) => s + af(g2.fee, g2.id), 0);
    const familyFees = (familyMembers || [])
      .filter((f) => f.parent_id === p.id)
      .filter((f) => hasStarted((groups || []).find((g2) => g2.id === f.group_id)))
      .reduce((s, f) => s + af(f.fee, f.group_id), 0);
    const extra = extraClasses + familyFees;
    const ovr = mon ? studentFeeOverride(p.id, asOfYear, asOfMonth) : null;
    if (ovr != null) return ovr;
    return computeTotalFee(
      extra ? [af(ownFeeOf(p), p.group_id), extra] : [af(ownFeeOf(p), p.group_id)],
    );
  }
  function expectedTotalFor(p, due) {
    const planType = p.payment_type || 'monthly';
    const realFee = realFeeFor(p, due.year, due.month);
    return planType === 'monthly'
      ? realFee
      : computePlanTotal(realFee, planType, due.year, due.month);
  }
  function toggleCash(name, p, due) {
    setCash((c) => {
      const willTurnOn = !c[name];
      if (willTurnOn && cashAmount[name] === undefined && due) {
        setCashAmount((a) => ({
          ...a,
          [name]: expectedTotalFor(p, due),
        }));
      }
      return {
        ...c,
        [name]: willTurnOn,
      };
    });
  }
  async function save() {
    setSaving(true);
    setSaveError('');
    const rows = roster.map((name) => ({
      group_id: group.id,
      session_date: date,
      student_name: name,
      status: status[name] || 'pr',
    }));
    const { error } = await sb.from('attendance').upsert(rows, {
      onConflict: 'group_id,session_date,student_name',
    });
    if (error) {
      setSaving(false);
      setSaveError(
        '❌ No se ha podido guardar: ' + error.message + '. Avisa a dirección con este mensaje.',
      );
      return;
    }
    const cashNames = roster.filter((name) => cash[name]);
    for (const name of cashNames) {
      const p = studentProfileFor(name);
      if (!p) continue;
      const due = cashPendingInfo(p);
      if (!due) continue;
      const { data: fresh } = await sb
        .from('payments')
        .select('status')
        .eq('student_id', p.id)
        .eq('year', due.year)
        .eq('month', due.month)
        .maybeSingle();
      if (fresh && (fresh.status === 'validated' || fresh.status === 'cash_reported')) continue;
      const planType = p.payment_type || 'monthly';
      const planMonths = monthsForPlan(planType, due.year, due.month);
      const amountEntered = parseFloat(cashAmount[name]);
      const total = !isNaN(amountEntered) ? amountEntered : expectedTotalFor(p, due);
      const rowsPay = planMonths.map((m, i) => ({
        student_id: p.id,
        year: m.year,
        month: m.month,
        status: 'cash_reported',
        amount: i === 0 ? total : 0,
        reported_by: teacherName,
        upload_date: todayISO,
      }));
      await sb.from('payments').upsert(rowsPay, {
        onConflict: 'student_id,year,month',
      });
      await sb.from('cash_ledger').insert({
        type: 'ingreso',
        amount: total,
        created_by: teacherName,
        note: `${p.display_name} — ${planType === 'monthly' ? MN[due.month] + ' ' + due.year : `${planMonths.length} meses desde ${MN[due.month]} ${due.year}`}`,
      });
    }
    setSaving(false);
    onClose();
  }
  const typeColors = {
    flexible: {
      bg: '#E4F7EC',
      fg: 'var(--verde)',
    },
    bono: {
      bg: '#FFF3D6',
      fg: '#6a4b00',
    },
    recuperación: {
      bg: '#E8F0FA',
      fg: 'var(--azul-oscuro)',
    },
  };
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3
          style={{
            marginTop: 0,
          }}
        >
          {group.name} — {date}
        </h3>
        <p
          style={{
            fontSize: 12,
            color: 'var(--gris)',
            marginTop: -8,
          }}
        >
          ✓ Asistió · ↩ Recuperable · ✗ No asistió · 💶 Me ha pagado en efectivo hoy
        </p>
        {roster.length === 0 && <div className="empty">No hay alumnos en esta clase todavía.</div>}
        {roster.map((name) => {
          const p = studentProfileFor(name);
          const pendingDue = cashPendingInfo(p);
          // Aviso de cobro: solo si debe el mes en curso y aún no ha pagado ni ha subido justificante
          const owesThisMonth =
            monthStatus instanceof Map &&
            !!pendingDue &&
            pendingDue.year === CY &&
            pendingDue.month === CM &&
            !paidThisMonth(p);
          const payByCash = p?.preferred_payment_method === 'efectivo';
          const type = attendeeType(name);
          const tc = typeColors[type];
          const expected = p && pendingDue ? expectedTotalFor(p, pendingDue) : null;
          return (
            <div
              key={name}
              style={{
                padding: '10px 0',
                borderBottom: '1px solid #EEF2F8',
              }}
            >
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 14,
                  marginBottom: 6,
                  lineHeight: 1.3,
                }}
              >
                {name}
                {type !== 'fija' && (
                  <span
                    className="badge"
                    style={{
                      background: tc.bg,
                      color: tc.fg,
                      fontSize: 10,
                      marginLeft: 6,
                      verticalAlign: 'middle',
                    }}
                  >
                    {type}
                  </span>
                )}
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4,1fr)',
                  gap: 6,
                }}
              >
                <button
                  style={{
                    padding: '8px 0',
                    borderRadius: 8,
                    border: 'none',
                    background: status[name] === 'pr' || !status[name] ? 'var(--verde)' : '#eee',
                    color: status[name] === 'pr' || !status[name] ? '#fff' : '#999',
                    fontSize: 15,
                  }}
                  onClick={() =>
                    setStatus((s) => ({
                      ...s,
                      [name]: 'pr',
                    }))
                  }
                >
                  ✓
                </button>
                <button
                  style={{
                    padding: '8px 0',
                    borderRadius: 8,
                    border: 'none',
                    background: status[name] === 'ar' ? 'var(--mostaza)' : '#eee',
                    color: status[name] === 'ar' ? '#fff' : '#999',
                    fontSize: 15,
                  }}
                  onClick={() =>
                    setStatus((s) => ({
                      ...s,
                      [name]: 'ar',
                    }))
                  }
                >
                  ↩
                </button>
                <button
                  style={{
                    padding: '8px 0',
                    borderRadius: 8,
                    border: 'none',
                    background: status[name] === 'ab' ? 'var(--rojo)' : '#eee',
                    color: status[name] === 'ab' ? '#fff' : '#999',
                    fontSize: 15,
                  }}
                  onClick={() =>
                    setStatus((s) => ({
                      ...s,
                      [name]: 'ab',
                    }))
                  }
                >
                  ✗
                </button>
                <button
                  disabled={!p}
                  title={!p ? 'Este alumno no tiene cuenta en la app' : ''}
                  style={{
                    padding: '8px 0',
                    borderRadius: 8,
                    border: 'none',
                    background: cash[name] ? 'var(--azul-oscuro)' : '#eee',
                    color: cash[name] ? '#fff' : '#999',
                    opacity: p ? 1 : 0.4,
                    fontSize: 15,
                  }}
                  onClick={() => toggleCash(name, p, pendingDue)}
                >
                  💶
                </button>
              </div>
              {owesThisMonth && (
                <div
                  style={{
                    fontSize: 12,
                    color: payByCash ? '#6a4b00' : 'var(--azul-oscuro)',
                    background: payByCash ? '#FFF3D6' : '#E8F0FA',
                    borderRadius: 6,
                    padding: '4px 8px',
                    marginTop: 6,
                  }}
                >
                  {payByCash ? '💶 Paga en efectivo — debe ' : '🏦 Paga por transferencia — debe '}
                  <b>{expected}€</b> de {MN[pendingDue.month]}
                  {payByCash ? '. Si te paga hoy, marca el botón 💶.' : '. Aún no consta su pago.'}
                </div>
              )}
              {cash[name] && pendingDue && (
                <div
                  style={{
                    marginTop: 8,
                    background: '#E8F0FA',
                    borderRadius: 8,
                    padding: 8,
                  }}
                >
                  <label
                    style={{
                      fontSize: 12,
                      color: 'var(--azul-oscuro)',
                      fontWeight: 700,
                      display: 'block',
                      marginBottom: 4,
                    }}
                  >
                    ¿Cuánto te ha pagado de verdad?
                  </label>
                  <input
                    type="number"
                    style={{
                      width: 100,
                    }}
                    value={cashAmount[name] ?? expected}
                    onChange={(e) =>
                      setCashAmount((a) => ({
                        ...a,
                        [name]: e.target.value,
                      }))
                    }
                  />
                  <span
                    style={{
                      fontSize: 11,
                      color: 'var(--gris)',
                      marginLeft: 6,
                    }}
                  >
                    € (lo normal son {expected}€ — cámbialo si te ha dado de más o de menos)
                  </span>
                </div>
              )}
            </div>
          );
        })}
        <div
          className="row"
          style={{
            marginTop: 16,
          }}
        >
          <button className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar asistencia'}
          </button>
        </div>
        {saveError && (
          <div
            style={{
              marginTop: 10,
              padding: '10px 12px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 600,
              background: '#FCE7E7',
              color: 'var(--rojo)',
            }}
          >
            {saveError}
          </div>
        )}
      </div>
    </div>
  );
}
