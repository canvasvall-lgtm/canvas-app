import { useState } from 'react';
import { sbUpdateChecked } from '../../../core/data/queries';
import { openReceipt } from '../../../core/data/receipts';
import { sb } from '../../../core/supabase';
import { CM, CY, MN, todayISO } from '../../../domain/dates';
import {
  computeDueMonth,
  computePlanTotal,
  computeTotalFee,
  groupFeeIn,
  monthsForPlan,
  olderPendingMonths,
  ownFeeOf,
  studentFeeOverride,
} from '../../../domain/fees';
import { COURSE_START } from '../../../domain/settings';
import { Field } from '../../../shared/Field';
import { PaymentsOverviewByGroup } from './PaymentsOverviewByGroup';

export function PaymentsView({
  groups,
  profiles,
  payments,
  extraEnrollments,
  familyMembers,
  reload,
}) {
  const [year, setYear] = useState(
    todayISO < COURSE_START ? parseInt(COURSE_START.slice(0, 4)) : CY,
  );
  const [month, setMonth] = useState(
    todayISO < COURSE_START ? parseInt(COURSE_START.slice(5, 7)) : CM,
  );
  const payingFamilyParentIds = new Set((familyMembers || []).map((f) => f.parent_id));
  const students = profiles.filter(
    (p) =>
      p.role === 'student' &&
      (p.group_id ||
        p.enrollment_mode === 'flex' ||
        payingFamilyParentIds.has(p.id) ||
        (extraEnrollments || []).some((e) => e.student_id === p.id)),
  );
  async function validate(studentId, filePath) {
    let q = sb
      .from('payments')
      .update({
        status: 'validated',
        validated_date: todayISO,
      })
      .eq('student_id', studentId);
    q = filePath ? q.eq('file_path', filePath) : q.eq('year', year).eq('month', month);
    if (!(await sbUpdateChecked(q, 'validar el pago'))) return;
    // Si este pago incluía matrícula, la marcamos como ya pagada en su perfil
    const { data: rows } = await sb
      .from('payments')
      .select('enrollment_fee_included')
      .eq('student_id', studentId)
      .gt('enrollment_fee_included', 0);
    if (rows && rows.length > 0)
      await sb.from('profiles').update({ enrollment_fee_paid: true }).eq('id', studentId);
    await reload();
  }
  function realFeeFor(s, asOfYear, asOfMonth) {
    // La cuota real incluye clases extra y familiares, pero solo si esa clase concreta ya ha
    // empezado para el mes que se está calculando (respeta el caso de Luz/Patry/Inge en octubre).
    const asOfKey = asOfYear * 12 + asOfMonth;
    function hasStarted(group) {
      if (!group || !group.start_date) return true;
      const startKey =
        parseInt(group.start_date.slice(0, 4)) * 12 + parseInt(group.start_date.slice(5, 7));
      return startKey <= asOfKey;
    }
    const mon = (s.payment_type || 'monthly') === 'monthly';
    const af = (fee, gid) => (mon ? groupFeeIn(fee, gid, asOfYear, asOfMonth) : fee || 0);
    const extraClasses = (extraEnrollments || [])
      .filter((e) => e.student_id === s.id)
      .map((e) => groups.find((g) => g.id === e.group_id))
      .filter((g) => hasStarted(g))
      .reduce((sum, g) => sum + af(g.fee, g.id), 0);
    const familyFees = (familyMembers || [])
      .filter((f) => f.parent_id === s.id)
      .filter((f) => hasStarted(groups.find((g) => g.id === f.group_id)))
      .reduce((sum, f) => sum + af(f.fee, f.group_id), 0);
    const extra = extraClasses + familyFees;
    const ovr = mon ? studentFeeOverride(s.id, asOfYear, asOfMonth) : null;
    if (ovr != null) return ovr;
    return computeTotalFee(
      extra ? [af(ownFeeOf(s), s.group_id), extra] : [af(ownFeeOf(s), s.group_id)],
    );
  }
  async function markManual(s) {
    const studentPays = payments.filter((pp) => pp.student_id === s.id);
    let due = computeDueMonth(s, studentPays);
    if (!due) {
      alert(
        `${s.display_name} ya tiene todo el curso pagado — no hay ningún mes pendiente al que aplicar esto.`,
      );
      return;
    }
    // Si hay meses anteriores sin pagar, preguntamos a cuál te refieres (del más antiguo al más reciente)
    const older = olderPendingMonths(s, studentPays, due);
    for (const m of older) {
      if (
        window.confirm(
          `${s.display_name} tiene pendiente ${MN[m.month]} ${m.year}.\n\n¿Quieres marcar como pagado ESE mes?\n\nAceptar → ${MN[m.month]} ${m.year}\nCancelar → pasar al siguiente mes pendiente`,
        )
      ) {
        due = { year: m.year, month: m.month };
        break;
      }
    }
    const planType = s.payment_type || 'monthly';
    const planMonths = monthsForPlan(planType, due.year, due.month);
    const realFee = realFeeFor(s, due.year, due.month);
    const pendingEnrollmentFee =
      s.enrollment_fee > 0 && !s.enrollment_fee_paid ? s.enrollment_fee : 0;
    const total =
      (planType === 'monthly'
        ? realFee
        : computePlanTotal(realFee, planType, due.year, due.month)) + pendingEnrollmentFee;
    const label =
      (planType === 'monthly'
        ? `la cuota de ${MN[due.month]} ${due.year}`
        : `su plan ${planType === 'quarterly' ? 'trimestral' : 'de curso completo'}, que cubre desde ${MN[due.month]} ${due.year} (${planMonths.length} meses)`) +
      (pendingEnrollmentFee > 0 ? ` (incluye ${pendingEnrollmentFee}€ de matrícula)` : '');
    if (
      !window.confirm(
        `¿Confirmas que ${s.display_name} ha pagado ${label} — total ${total}€ — por WhatsApp/efectivo u otra vía fuera de la app?`,
      )
    )
      return;
    const rows = planMonths.map((m, i) => ({
      student_id: s.id,
      year: m.year,
      month: m.month,
      status: 'validated',
      amount: i === 0 ? total : 0,
      enrollment_fee_included: i === 0 ? pendingEnrollmentFee : 0,
      validated_date: todayISO,
      upload_date: todayISO,
      filename: 'Pago manual (dirección)',
    }));
    const { error: upErr } = await sb.from('payments').upsert(rows, {
      onConflict: 'student_id,year,month',
    });
    if (upErr) {
      alert('No se ha podido registrar el pago: ' + upErr.message);
      return;
    }
    if (pendingEnrollmentFee > 0) {
      const { error: feeErr } = await sb
        .from('profiles')
        .update({ enrollment_fee_paid: true })
        .eq('id', s.id);
      if (feeErr)
        alert(
          'El pago se ha guardado, pero no se ha podido marcar la matrícula como pagada: ' +
            feeErr.message,
        );
    }
    await reload();
  }
  async function view(path) {
    await openReceipt(['receipts'], path);
  }
  const [showMonthDetail, setShowMonthDetail] = useState(false);
  return (
    <div>
      <PaymentsOverviewByGroup
        groups={groups}
        profiles={profiles}
        extraEnrollments={extraEnrollments}
        familyMembers={familyMembers}
        payments={payments}
        onValidate={validate}
        onMarkManual={markManual}
      />
      <button className="btn-ghost" onClick={() => setShowMonthDetail((s) => !s)}>
        {showMonthDetail ? 'Ocultar' : 'Ver'} un mes concreto (histórico)
      </button>
      {showMonthDetail && (
        <div
          style={{
            marginTop: 12,
          }}
        >
          <div
            className="row"
            style={{
              marginBottom: 10,
              alignItems: 'flex-end',
            }}
          >
            <div className="col">
              <Field label="Mes">
                <select value={month} onChange={(e) => setMonth(parseInt(e.target.value))}>
                  {MN.slice(1).map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="col">
              <Field label="Año">
                <select value={year} onChange={(e) => setYear(parseInt(e.target.value))}>
                  {[CY - 1, CY, CY + 1].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Alumno</th>
                  <th>Teléfono</th>
                  <th>Cuota mensual base</th>
                  <th>Plan</th>
                  <th>Estado</th>
                  <th>Justificante</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {students.map((s) => {
                  const p = payments.find(
                    (pp) => pp.student_id === s.id && pp.year === year && pp.month === month,
                  );
                  const planLabel =
                    {
                      monthly: 'Mensual',
                      quarterly: 'Trimestral',
                      annual: 'Curso completo',
                    }[s.payment_type] || 'Mensual';
                  return (
                    <tr key={s.id}>
                      <td>{s.display_name}</td>
                      <td>{s.guardian_phone || '—'}</td>
                      <td>{s.fee}€</td>
                      <td>{planLabel}</td>
                      <td>
                        {p?.status === 'validated' ? (
                          <span className="badge badge-ok">Validado</span>
                        ) : p?.status === 'uploaded' ? (
                          <span className="badge badge-warn">Subido</span>
                        ) : (
                          <span className="badge badge-bad">Pendiente</span>
                        )}
                      </td>
                      <td>
                        {p?.file_path && (
                          <a
                            href="#"
                            onClick={(e) => {
                              e.preventDefault();
                              view(p.file_path);
                            }}
                          >
                            Ver
                          </a>
                        )}
                      </td>
                      <td>
                        {p?.status === 'uploaded' && (
                          <button
                            className="btn-secondary"
                            style={{
                              marginBottom: 4,
                            }}
                            onClick={() => validate(s.id, p.file_path)}
                          >
                            Validar{s.payment_type !== 'monthly' ? ' (todos los meses)' : ''}
                          </button>
                        )}
                        {p?.status !== 'validated' && (
                          <button
                            className="btn-ghost"
                            style={{
                              padding: '4px 8px',
                              fontSize: 11,
                            }}
                            onClick={() => markManual(s)}
                          >
                            Marcar pagado (manual)
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
