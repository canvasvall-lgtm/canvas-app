import { useEffect, useMemo, useState } from 'react';
import { sb } from '../../core/supabase';
import { CM, CY, MN } from '../../domain/dates';
import {
  computeBirthdayPayForTeacher,
  computeRevenueShareForTeacher,
  computeTeacherPay,
  computeWorkshopPayForTeacher,
} from '../../domain/teacher-pay';
import { Field } from '../../shared/Field';
import { TeacherDetailTable } from '../direccion/profesoras/TeacherDetailTable';

export function MyHoursPanel({
  teacherName,
  groups,
  attendance,
  rates,
  tiers,
  profiles,
  extraEnrollments,
  familyMembers,
  cancelledSessions,
}) {
  const [year, setYear] = useState(CY);
  const [month, setMonth] = useState(CM);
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
  const [monoWorkshops, setMonoWorkshops] = useState([]);
  const [monoRegs, setMonoRegs] = useState([]);
  useEffect(() => {
    sb.from('workshops')
      .select('*')
      .eq('teacher', teacherName)
      .then(({ data }) => setMonoWorkshops(data || []));
  }, [teacherName]);
  useEffect(() => {
    if (monoWorkshops.length === 0) {
      setMonoRegs([]);
      return;
    }
    sb.from('workshop_registrations')
      .select('*')
      .in(
        'workshop_id',
        monoWorkshops.map((w) => w.id),
      )
      .then(({ data }) => setMonoRegs(data || []));
  }, [monoWorkshops]);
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
  const mine = byTeacher[teacherName] || {
    hours: 0,
    total: 0,
    sessions: 0,
  };
  const share = useMemo(
    () =>
      computeRevenueShareForTeacher(teacherName, year, month, {
        groups,
        profiles,
        extraEnrollments,
        familyMembers,
      }),
    [teacherName, year, month, groups, profiles, extraEnrollments, familyMembers],
  );
  const rate = rates.find((r) => r.teacher_name === teacherName)?.rate_per_hour;
  const birthdayPay = useMemo(
    () => computeBirthdayPayForTeacher(teacherName, year, month, birthdayWorkshops),
    [teacherName, year, month, birthdayWorkshops],
  );
  const workshopPay = useMemo(
    () => computeWorkshopPayForTeacher(teacherName, year, month, monoWorkshops, monoRegs),
    [teacherName, year, month, monoWorkshops, monoRegs],
  );
  const totalConReparto = mine.total + share.total + birthdayPay.total + workshopPay.total;
  return (
    <div className="card">
      <h3
        style={{
          marginTop: 0,
        }}
      >
        Mis horas y pago estimado
      </h3>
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
      <p
        style={{
          fontSize: 13,
          color: 'var(--gris)',
        }}
      >
        Tu tarifa base: <b>{rate != null ? rate + '€/h' : '—'}</b>. Incentivo extra si una clase
        tiene 6 o más alumnos.
      </p>
      <div className="row">
        <div className="col card">
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            {mine.sessions}
          </div>
          <div
            style={{
              color: 'var(--gris)',
            }}
          >
            Sesiones dadas
          </div>
        </div>
        <div className="col card">
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
            }}
          >
            {mine.hours.toFixed(1)}h
          </div>
          <div
            style={{
              color: 'var(--gris)',
            }}
          >
            Horas totales
          </div>
        </div>
        <div className="col card">
          <div
            style={{
              fontSize: 22,
              fontWeight: 800,
              color: 'var(--verde)',
            }}
          >
            {totalConReparto.toFixed(2)}€
          </div>
          <div
            style={{
              color: 'var(--gris)',
            }}
          >
            Total estimado
          </div>
        </div>
      </div>
      {share.details.length > 0 && (
        <div
          className="card"
          style={{
            marginTop: 14,
            borderLeft: '4px solid var(--mostaza)',
            background: '#FFF3D6',
          }}
        >
          <h4
            style={{
              marginTop: 0,
            }}
          >
            💰 Reparto de ingresos (75% / 25%)
          </h4>
          <p
            style={{
              fontSize: 13,
              color: '#6a4b00',
            }}
          >
            Estas clases se pagan de forma distinta: en vez de tarifa por hora, cobras el <b>75%</b>{' '}
            de lo que ingresa esa clase concreta, y la academia se queda el 25% restante.
          </p>
          {share.details.map((det, i) => (
            <div
              key={i}
              style={{
                fontSize: 13,
                marginBottom: 4,
              }}
            >
              <b>{det.group}</b>: {det.roster} alumnos × {det.fee}€/mes = {det.revenue}€ de ingresos
              → tu 75% son <b>{det.share}€</b>
            </div>
          ))}
          <div
            style={{
              fontWeight: 800,
              fontSize: 18,
              marginTop: 8,
              color: 'var(--mostaza)',
            }}
          >
            Total por reparto: {share.total.toFixed(2)}€
          </div>
        </div>
      )}
      <p
        style={{
          fontSize: 12,
          color: 'var(--gris)',
          marginTop: 10,
        }}
      >
        Este cálculo se basa en las sesiones en las que has pasado lista (para tus clases por horas)
        y en el alumnado inscrito hoy (para tus clases de reparto de ingresos). Si falta alguna
        sesión por pasar lista, hazlo y el total se actualizará solo.
      </p>
      <h4
        style={{
          marginTop: 16,
          marginBottom: 6,
        }}
      >
        Detalle día a día (clases por horas)
      </h4>
      <TeacherDetailTable
        teacherName={teacherName}
        year={year}
        month={month}
        groups={groups}
        attendance={attendance}
        rates={rates}
        tiers={tiers}
        overrides={overrides}
      />
    </div>
  );
}
