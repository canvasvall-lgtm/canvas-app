import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { sbDeleteChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { DNF, MN } from '../../../domain/dates';
import { computeTeacherSessionsDetail } from '../../../domain/teacher-pay';
import { BarChart } from '../../../shared/BarChart';
import { Field } from '../../../shared/Field';

export function TeacherDetailTable({
  teacherName,
  year,
  month,
  groups,
  attendance,
  rates,
  tiers,
  overrides,
  cancelledSessions,
}: any) {
  const [savingAdj, setSavingAdj] = useState(false);
  const rows = useMemo(
    () =>
      computeTeacherSessionsDetail(teacherName, year, month, {
        groups,
        attendance,
        rates,
        tiers,
        overrides,
        cancelledSessions,
      }),
    [teacherName, year, month, groups, attendance, rates, tiers, overrides, cancelledSessions],
  );
  const weekChart = useMemo(() => {
    const byWeek = {};
    rows.forEach((r) => {
      const d = new Date(r.date + 'T00:00:00');
      const weekNum = Math.ceil(d.getDate() / 7);
      byWeek[weekNum] = (byWeek[weekNum] || 0) + r.subtotal;
    });
    return Object.entries(byWeek)
      .sort((a, b) => (a[0] as any) - (b[0] as any))
      .map(([w, v]) => ({
        label: 'Sem ' + w,
        value: Math.round((v as any) * 100) / 100,
      }));
  }, [rows]);
  const [adjustments, setAdjustments] = useState([]);
  const [editingAdj, setEditingAdj] = useState(null);
  function loadAdjustments() {
    sb.from('teacher_pay_adjustments')
      .select('*')
      .eq('teacher_name', teacherName)
      .eq('year', year)
      .eq('month', month)
      .order('created_at')
      .then(({ data }) => setAdjustments(data || []));
  }
  useEffect(loadAdjustments, [teacherName, year, month]);
  async function saveAdjustment() {
    if (!editingAdj.description.trim()) {
      alert('Describe brevemente el motivo del ajuste.');
      return;
    }
    const amt = parseFloat(editingAdj.amount);
    if (isNaN(amt)) {
      alert('Indica un importe válido (puede ser negativo).');
      return;
    }
    if (savingAdj) return;
    setSavingAdj(true);
    const row = {
      teacher_name: teacherName,
      year,
      month,
      description: editingAdj.description.trim(),
      amount: amt,
    };
    const { error } = editingAdj.id
      ? await sb.from('teacher_pay_adjustments').update(row).eq('id', editingAdj.id)
      : await sb.from('teacher_pay_adjustments').insert(row);
    setSavingAdj(false);
    if (error) {
      alert('No se ha podido guardar el ajuste: ' + error.message);
      return;
    }
    setEditingAdj(null);
    loadAdjustments();
  }
  async function removeAdjustment(id) {
    if (!window.confirm('¿Borrar este ajuste?')) return;
    const { error } = await sbDeleteChecked(
      sb.from('teacher_pay_adjustments').delete().eq('id', id),
    );
    if (error) {
      alert('No se ha podido borrar: ' + error.message);
      return;
    }
    loadAdjustments();
  }
  const sessionsTotal = rows.reduce((s, r) => s + r.subtotal, 0);
  const adjustmentsTotal = adjustments.reduce((s, a) => s + a.amount, 0);
  const finalTotal = Math.round((sessionsTotal + adjustmentsTotal) * 100) / 100;
  return (
    <div>
      {rows.length === 0 ? (
        <div className="empty">
          Todavía no hay ninguna clase con lista pasada en {MN[month]} {year} para esta profesora.
          En cuanto pase lista de alguna sesión, aparecerá aquí.
        </div>
      ) : (
        <React.Fragment>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Día</th>
                  <th>Clase</th>
                  <th>Horas</th>
                  <th>Alumnos que asistieron</th>
                  <th>Tarifa+incentivo</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>
                      {DNF[r.day - 1]} {r.date}
                    </td>
                    <td>{r.groupName}</td>
                    <td>{r.hours}h</td>
                    <td>
                      {r.present}
                      <span
                        style={{
                          display: 'block',
                          fontSize: 11,
                          color: 'var(--gris)',
                        }}
                      >
                        inscritos hoy: {r.students}
                      </span>
                    </td>
                    <td>
                      {r.rate}€/h{' '}
                      {r.bonus > 0 && (
                        <span
                          style={{
                            color: 'var(--verde)',
                          }}
                        >
                          +{r.bonus}€/h
                        </span>
                      )}
                    </td>
                    <td>
                      <b>{r.subtotal}€</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h4
            style={{
              marginBottom: 4,
            }}
          >
            Por semana
          </h4>
          <BarChart data={weekChart} color="var(--verde)" />
        </React.Fragment>
      )}
      <div
        className="card"
        style={{
          marginTop: 14,
          borderLeft: '4px solid var(--mostaza)',
        }}
      >
        <h4
          style={{
            marginTop: 0,
          }}
        >
          Ajustes manuales de {MN[month]} {year}
        </h4>
        <p
          style={{
            fontSize: 12,
            color: 'var(--gris)',
            marginTop: -6,
          }}
        >
          Para casos como una clase que no se pudo pasar lista por un fallo, o una compensación por
          baja asistencia ajena a la profesora. Puede ser positivo (más pago) o negativo (menos).
        </p>
        {adjustments.length === 0 && (
          <div
            style={{
              fontSize: 13,
              color: 'var(--gris)',
            }}
          >
            Sin ajustes este mes.
          </div>
        )}
        {adjustments.map((a) => (
          <div
            key={a.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '6px 0',
              borderBottom: '1px solid #EEF2F8',
              fontSize: 13,
            }}
          >
            <span>{a.description}</span>
            <span
              className="row"
              style={{
                gap: 6,
              }}
            >
              <b
                style={{
                  color: a.amount >= 0 ? 'var(--verde)' : 'var(--rojo)',
                }}
              >
                {a.amount >= 0 ? '+' : ''}
                {a.amount}€
              </b>
              <button
                className="btn-ghost"
                style={{
                  padding: '2px 8px',
                  fontSize: 11,
                }}
                onClick={() =>
                  setEditingAdj({
                    ...a,
                  })
                }
              >
                Editar
              </button>
              <button
                className="btn-ghost"
                style={{
                  padding: '2px 8px',
                  fontSize: 11,
                  color: 'var(--rojo)',
                }}
                onClick={() => removeAdjustment(a.id)}
              >
                Borrar
              </button>
            </span>
          </div>
        ))}
        {editingAdj ? (
          <div
            style={{
              marginTop: 10,
              background: 'var(--fondo)',
              borderRadius: 10,
              padding: 12,
            }}
          >
            <Field label="Descripción (ej: clase del 12/9, fallo de la app al pasar lista)">
              <input
                value={editingAdj.description}
                onChange={(e) =>
                  setEditingAdj({
                    ...editingAdj,
                    description: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Importe (€) — negativo para restar">
              <input
                type="number"
                value={editingAdj.amount}
                onChange={(e) =>
                  setEditingAdj({
                    ...editingAdj,
                    amount: e.target.value,
                  })
                }
              />
            </Field>
            <div className="row">
              <button className="btn-ghost" onClick={() => setEditingAdj(null)}>
                Cancelar
              </button>
              <button className="btn-primary" disabled={savingAdj} onClick={saveAdjustment}>
                {savingAdj ? 'Guardando…' : 'Guardar ajuste'}
              </button>
            </div>
          </div>
        ) : (
          <button
            className="btn-ghost"
            style={{
              marginTop: 8,
            }}
            onClick={() =>
              setEditingAdj({
                description: '',
                amount: '',
              })
            }
          >
            + Añadir ajuste
          </button>
        )}
      </div>
      <div
        className="card"
        style={{
          marginTop: 10,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontSize: 13,
            color: 'var(--gris)',
          }}
        >
          Total de {MN[month]} {year} (clases {adjustments.length > 0 ? '+ ajustes' : ''})
        </div>
        <div
          style={{
            fontSize: 26,
            fontWeight: 800,
            color: 'var(--azul-oscuro)',
          }}
        >
          {finalTotal}€
        </div>
      </div>
    </div>
  );
}
