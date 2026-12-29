import { useEffect, useMemo, useState } from 'react';
import { sb } from '../../../core/supabase';
import { CM, CY, MN } from '../../../domain/dates';
import {
  computeBirthdayPayForTeacher,
  computeRevenueShareForTeacher,
  computeTeacherPay,
  computeWorkshopPayForTeacher,
  estimateTeacherPay,
} from '../../../domain/teacher-pay';
import { TEACHERS } from '../../../domain/teachers';
import { Field } from '../../../shared/Field';
import { SubstitutionsManager } from './SubstitutionsManager';
import { TeacherDetailTable } from './TeacherDetailTable';

export function TeacherPayView({
  groups,
  attendance,
  rates,
  tiers,
  profiles,
  extraEnrollments,
  familyMembers,
  cancelledSessions,
}: any) {
  const [year, setYear] = useState(CY);
  const [month, setMonth] = useState(CM);
  const [detailTeacher, setDetailTeacher] = useState(null);
  const [overrides, setOverrides] = useState([]);
  useEffect(() => {
    sb.from('session_teacher_overrides')
      .select('*')
      .then(({ data }) => setOverrides(data || []));
  }, []);
  const [birthdayWorkshops, setBirthdayWorkshops] = useState([]);
  useEffect(() => {
    sb.from('birthday_workshops')
      .select('*')
      .then(({ data }) => setBirthdayWorkshops(data || []));
  }, []);
  const birthdayByTeacher = useMemo(() => {
    const map = {};
    TEACHERS.forEach((t) => {
      map[t] = computeBirthdayPayForTeacher(t, year, month, birthdayWorkshops);
    });
    return map;
  }, [year, month, birthdayWorkshops]);
  const [monoWorkshops, setMonoWorkshops] = useState([]);
  const [monoRegs, setMonoRegs] = useState([]);
  useEffect(() => {
    sb.from('workshops')
      .select('*')
      .then(({ data }) => setMonoWorkshops(data || []));
    sb.from('workshop_registrations')
      .select('*')
      .then(({ data }) => setMonoRegs(data || []));
  }, []);
  const workshopPayByTeacher = useMemo(() => {
    const map = {};
    TEACHERS.forEach((t) => {
      map[t] = computeWorkshopPayForTeacher(t, year, month, monoWorkshops, monoRegs);
    });
    return map;
  }, [year, month, monoWorkshops, monoRegs]);
  const [payAdjustments, setPayAdjustments] = useState([]);
  useEffect(() => {
    sb.from('teacher_pay_adjustments')
      .select('*')
      .eq('year', year)
      .eq('month', month)
      .then(({ data }) => setPayAdjustments(data || []));
  }, [year, month]);
  const adjustmentsByTeacher = useMemo(() => {
    const map = {};
    TEACHERS.forEach((t) => {
      map[t] = payAdjustments.filter((a) => a.teacher_name === t).reduce((s, a) => s + a.amount, 0);
    });
    return map;
  }, [payAdjustments]);
  const byTeacher = useMemo(
    () =>
      computeTeacherPay(year, month, {
        groups,
        attendance,
        rates,
        tiers,
        overrides,
        cancelledSessions,
      }),
    [year, month, groups, attendance, rates, tiers, overrides, cancelledSessions],
  );
  const shareByTeacher = useMemo(() => {
    const map = {};
    TEACHERS.forEach((t) => {
      map[t] = computeRevenueShareForTeacher(t, year, month, {
        groups,
        profiles,
        extraEnrollments,
        familyMembers,
      });
    });
    return map;
  }, [year, month, groups, profiles, extraEnrollments, familyMembers]);
  const estimates = useMemo(() => {
    const map = {};
    TEACHERS.forEach((t) => {
      map[t] = estimateTeacherPay(t, year, month, {
        groups,
        profiles,
        extraEnrollments,
        familyMembers,
        rates,
        tiers,
        cancelledSessions,
      });
    });
    return map;
  }, [
    year,
    month,
    groups,
    profiles,
    extraEnrollments,
    familyMembers,
    rates,
    tiers,
    cancelledSessions,
  ]);
  function realTotalFor(t) {
    return (
      (byTeacher[t]?.total || 0) +
      (shareByTeacher[t]?.total || 0) +
      (birthdayByTeacher[t]?.total || 0) +
      (workshopPayByTeacher[t]?.total || 0) +
      (adjustmentsByTeacher[t] || 0)
    );
  }
  function estTotalFor(t) {
    return (
      (estimates[t]?.total || 0) +
      (shareByTeacher[t]?.total || 0) +
      (birthdayByTeacher[t]?.total || 0) +
      (workshopPayByTeacher[t]?.total || 0) +
      (adjustmentsByTeacher[t] || 0)
    );
  }
  const totalReal = TEACHERS.reduce((s, t) => s + realTotalFor(t), 0);
  const totalEstimado = TEACHERS.reduce((s, t) => s + estTotalFor(t), 0);
  return (
    <div>
      <SubstitutionsManager groups={groups} />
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
      <div
        className="row"
        style={{
          marginBottom: 14,
        }}
      >
        <div className="col card">
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            {totalReal.toFixed(2)}€
          </div>
          <div
            style={{
              color: 'var(--gris)',
              fontSize: 12,
            }}
          >
            Total pago profesoras — real {MN[month]} {year}
          </div>
        </div>
        <div className="col card">
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: 'var(--azul-oscuro)',
            }}
          >
            {totalEstimado.toFixed(2)}€
          </div>
          <div
            style={{
              color: 'var(--gris)',
              fontSize: 12,
            }}
          >
            Total pago profesoras — estimado {MN[month]} {year}
          </div>
        </div>
      </div>
      <p
        style={{
          fontSize: 13,
          color: 'var(--gris)',
        }}
      >
        "Real" se calcula a partir de las sesiones con asistencia ya registrada. "Estimación"
        calcula, según el calendario escolar y el alumnado inscrito hoy, cuánto se prevé pagar ese
        mes si dan todas las clases previstas — este total estimado ya se incluye automáticamente en
        los gastos previstos del Dashboard. Aerografía, Manos Creativas y Arte Textil se pagan por
        reparto de ingresos (75%/25%), no por horas — se suman igual al total. Toca una tarjeta para
        ver el detalle.
      </p>
      {TEACHERS.map((t) => {
        const d = byTeacher[t] || {
          hours: 0,
          total: 0,
          sessions: 0,
        };
        const est = estimates[t] || {
          sessions: 0,
          hours: 0,
          total: 0,
        };
        const share = shareByTeacher[t] || {
          total: 0,
          details: [],
        };
        const open = detailTeacher === t;
        return (
          <div
            key={t}
            className="card"
            style={{
              marginBottom: 10,
              cursor: 'pointer',
            }}
            onClick={() => setDetailTeacher(open ? null : t)}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  fontWeight: 800,
                  color: 'var(--azul-oscuro)',
                  fontSize: 15,
                }}
              >
                {t}
              </div>
              <button
                className="btn-ghost"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setDetailTeacher(open ? null : t);
                }}
              >
                {open ? 'Cerrar' : 'Ver detalle'}
              </button>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px 12px',
                marginTop: 10,
                fontSize: 13,
              }}
            >
              <div>
                <div
                  style={{
                    color: 'var(--gris)',
                    fontSize: 11,
                  }}
                >
                  REAL este mes (por horas)
                </div>
                <div>
                  {d.sessions} sesiones · {d.hours.toFixed(1)}h
                </div>
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: 16,
                  }}
                >
                  {d.total.toFixed(2)}€
                </div>
              </div>
              <div>
                <div
                  style={{
                    color: 'var(--gris)',
                    fontSize: 11,
                  }}
                >
                  ESTIMACIÓN del mes (por horas)
                </div>
                <div>
                  {est.sessions} sesiones · {est.hours}h
                </div>
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: 16,
                    color: 'var(--azul-oscuro)',
                  }}
                >
                  {est.total}€
                </div>
              </div>
            </div>
            {share.details.length > 0 && (
              <div
                style={{
                  marginTop: 10,
                  paddingTop: 10,
                  borderTop: '1px dashed #E2E8F0',
                }}
              >
                <div
                  style={{
                    color: 'var(--gris)',
                    fontSize: 11,
                    marginBottom: 4,
                  }}
                >
                  REPARTO DE INGRESOS (75% para ella / 25% para la academia)
                </div>
                {share.details.map((det, i) => (
                  <div
                    key={i}
                    style={{
                      fontSize: 12,
                      marginBottom: 2,
                    }}
                  >
                    {det.group}: {det.roster} alumnos × {det.fee}€ = {det.revenue}€ →{' '}
                    <b>{det.share}€</b> para {t}
                  </div>
                ))}
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: 16,
                    marginTop: 4,
                    color: 'var(--mostaza)',
                  }}
                >
                  {share.total.toFixed(2)}€
                </div>
              </div>
            )}
            <div
              style={{
                marginTop: 10,
                paddingTop: 8,
                borderTop: '1px solid #EEF2F8',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
              }}
            >
              <span style={{ fontSize: 12, color: 'var(--gris)' }}>
                TOTAL {MN[month]} (horas + reparto + talleres + cumpleaños + ajustes)
              </span>
              <b style={{ fontSize: 17, color: 'var(--azul-oscuro)' }}>
                {realTotalFor(t).toFixed(2)}€
              </b>
            </div>
            {open && (
              <div
                // Todo lo que hay dentro del detalle (botones, campos) no debe cerrar la tarjeta de la profesora
                onClick={(e) => e.stopPropagation()}
                style={{
                  marginTop: 12,
                  borderTop: '1px solid #EEF2F8',
                  paddingTop: 12,
                  cursor: 'default',
                }}
              >
                <h4 style={{ marginTop: 0 }}>
                  Detalle de {t} — {MN[month]} {year}
                </h4>
                <TeacherDetailTable
                  teacherName={t}
                  year={year}
                  month={month}
                  groups={groups}
                  attendance={attendance}
                  rates={rates}
                  tiers={tiers}
                  overrides={overrides}
                  cancelledSessions={cancelledSessions}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
