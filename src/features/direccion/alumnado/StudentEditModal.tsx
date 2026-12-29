import { useEffect, useState } from 'react';
import { sbDeleteChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { DNF, MN, ageFromBirthdate, todayISO } from '../../../domain/dates';
import { BONO_PRICES, computeDueMonth, monthsForPlan } from '../../../domain/fees';
import { COURSE_END, COURSE_START_YEAR } from '../../../domain/settings';
import { DateInputES } from '../../../shared/DateInputES';
import { Field } from '../../../shared/Field';
import { FeeAdjustmentsEditor } from '../../comun/FeeAdjustmentsEditor';
import { WeeklyTimetable } from '../../comun/WeeklyTimetable';
import { PaymentHistoryView } from '../economico/PaymentHistoryView';
import { RecoveryManagerForCEO } from '../inicio/RecoveryManagerForCEO';
import { ManageStudentSessionsModal } from './ManageStudentSessionsModal';
import { PaymentEditorModal } from './PaymentEditorModal';

export function StudentEditModal({ p, onClose, onSaved, allGroups }) {
  const [f, setF] = useState({
    display_name: p.display_name || '',
    birthdate: p.birthdate || '',
    guardian_name: p.guardian_name || '',
    guardian_phone: p.guardian_phone || '',
    guardian_email: p.guardian_email || '',
    enrollment_start_year: p.enrollment_start_year || '',
    enrollment_start_month: p.enrollment_start_month || '',
    enrollment_fee: p.enrollment_fee != null ? p.enrollment_fee : '',
    enrollment_fee_paid: !!p.enrollment_fee_paid,
  });
  const [saving, setSaving] = useState(false);
  const [addingPass, setAddingPass] = useState(false);
  const [err, setErr] = useState('');
  const [passes, setPasses] = useState([]);
  const [newPassType, setNewPassType] = useState('bono5');
  const [changingGroup, setChangingGroup] = useState(false);
  const [newGroupChoice, setNewGroupChoice] = useState(null);
  const [groupMsg, setGroupMsg] = useState('');
  const [annualAmount, setAnnualAmount] = useState('');
  const [annualMsg, setAnnualMsg] = useState('');
  const [myPayments, setMyPayments] = useState([]);
  const [editingPayments, setEditingPayments] = useState(false);
  const [paymentsChanged, setPaymentsChanged] = useState(false);
  useEffect(() => {
    sb.from('payments')
      .select('*')
      .eq('student_id', p.id)
      .then(({ data }) => setMyPayments(data || []));
  }, []);
  const age = f.birthdate ? ageFromBirthdate(f.birthdate) : null;
  const isMinor = age !== null && age < 18;
  const currentGroup = (allGroups || []).find((g) => g.id === p.group_id);
  function loadPasses() {
    sb.from('flex_passes')
      .select('*')
      .eq('student_id', p.id)
      .order('created_at', {
        ascending: false,
      })
      .then(({ data }) => setPasses(data || []));
  }
  useEffect(loadPasses, []);
  const [extraClasses, setExtraClasses] = useState([]);
  function loadExtraClasses() {
    sb.from('student_groups')
      .select('*')
      .eq('student_id', p.id)
      .then(({ data }) => setExtraClasses(data || []));
  }
  useEffect(loadExtraClasses, []);
  async function removeAnyClassCEO(groupId, groupName, isPrimary) {
    if (
      !window.confirm(
        `¿Seguro que quieres quitar a ${p.display_name} de "${groupName}"? Perderá su plaza en esa clase.`,
      )
    )
      return;
    const { data: freshExtras } = await sb
      .from('student_groups')
      .select('*')
      .eq('student_id', p.id);
    const currentExtras = freshExtras || [];
    if (!isPrimary) {
      const row = currentExtras.find((r) => r.group_id === groupId);
      if (row) {
        const { error } = await sbDeleteChecked(
          sb.from('student_groups').delete().eq('id', row.id),
        );
        if (error) {
          alert('No se ha podido quitar: ' + error.message);
          return;
        }
      }
    } else {
      if (currentExtras.length > 0) {
        const promoted = currentExtras[0];
        const promotedGroup = (allGroups || []).find((g) => g.id === promoted.group_id);
        const { error: updErr } = await sb
          .from('profiles')
          .update({ group_id: promoted.group_id, fee: promotedGroup?.fee || 0 })
          .eq('id', p.id);
        if (updErr) {
          alert('No se ha podido quitar: ' + updErr.message);
          return;
        }
        const { error: delErr } = await sbDeleteChecked(
          sb.from('student_groups').delete().eq('id', promoted.id),
        );
        if (delErr) {
          alert('No se ha podido quitar: ' + delErr.message);
          return;
        }
      } else {
        const { error } = await sb.from('profiles').update({ group_id: null }).eq('id', p.id);
        if (error) {
          alert('No se ha podido quitar: ' + error.message);
          return;
        }
      }
    }
    loadExtraClasses();
    onSaved();
  }
  async function save() {
    setSaving(true);
    setErr('');
    const { error } = await sb
      .from('profiles')
      .update({
        display_name: f.display_name.trim(),
        birthdate: f.birthdate || null,
        guardian_name: f.guardian_name.trim() || null,
        guardian_phone: f.guardian_phone.trim() || null,
        guardian_email: f.guardian_email.trim() || null,
        enrollment_start_year: f.enrollment_start_year ? parseInt(f.enrollment_start_year) : null,
        enrollment_start_month: f.enrollment_start_month
          ? parseInt(f.enrollment_start_month)
          : null,
        enrollment_fee: f.enrollment_fee !== '' ? parseFloat(f.enrollment_fee) : null,
        enrollment_fee_paid: !!f.enrollment_fee_paid,
      })
      .eq('id', p.id);
    setSaving(false);
    if (error) {
      setErr(error.message);
      return;
    }
    onSaved();
  }
  const [deleting, setDeleting] = useState(false);
  const [managingSessions, setManagingSessions] = useState(false);
  const [viewingHistory, setViewingHistory] = useState(false);
  async function deleteForever() {
    setErr('');
    const { data: myFamily } = await sb
      .from('family_members')
      .select('id, display_name')
      .eq('parent_id', p.id);
    const familyNote =
      myFamily && myFamily.length > 0
        ? `\n\nEsto también borrará a estos familiares suyos: ${myFamily.map((f) => f.display_name).join(', ')}.`
        : '';
    if (
      !window.confirm(
        `¿Borrar a ${p.display_name} de la aplicación por completo? No se puede deshacer.${familyNote}\n\nOjo: esto NO borra su acceso de inicio de sesión (email/contraseña) — eso hay que hacerlo aparte desde Authentication en Supabase si además quieres liberar ese email.`,
      )
    )
      return;
    setDeleting(true);
    if (myFamily && myFamily.length > 0) {
      const { error: famErr } = await sb.from('family_members').delete().eq('parent_id', p.id);
      if (famErr) {
        setDeleting(false);
        setErr('No se han podido borrar sus familiares: ' + famErr.message);
        return;
      }
    }
    const { error: delErr } = await sbDeleteChecked(sb.from('profiles').delete().eq('id', p.id));
    setDeleting(false);
    if (delErr) {
      setErr('No se ha podido borrar: ' + delErr.message);
      return;
    }
    onSaved();
  }
  async function addPass() {
    if (addingPass) return;
    setAddingPass(true);
    const info = BONO_PRICES[newPassType];
    const { error } = await sb.from('flex_passes').insert({
      student_id: p.id,
      pass_type: newPassType,
      total_sessions: info.sessions,
      valid_until: COURSE_END,
      price_paid: info.price,
    });
    setAddingPass(false);
    if (error) {
      alert('No se ha podido asignar el bono: ' + error.message);
      return;
    }
    loadPasses();
  }
  async function confirmChangeGroup() {
    if (!newGroupChoice) return;
    const update: any = {
      group_id: newGroupChoice.id,
      fee: newGroupChoice.fee,
    };
    if (newGroupChoice.start_date) {
      const gY = parseInt(newGroupChoice.start_date.slice(0, 4)),
        gM = parseInt(newGroupChoice.start_date.slice(5, 7));
      const currentStart = (p.enrollment_start_year || 0) * 12 + (p.enrollment_start_month || 0);
      if (gY * 12 + gM > currentStart) {
        update.enrollment_start_year = gY;
        update.enrollment_start_month = gM;
      }
    }
    const { error } = await sb.from('profiles').update(update).eq('id', p.id);
    if (error) {
      setGroupMsg(error.message);
      return;
    }
    setGroupMsg('✅ Clase cambiada.');
    setChangingGroup(false);
    setNewGroupChoice(null);
    onSaved();
  }
  async function removeFromClasses() {
    if (
      !window.confirm(
        `¿Seguro que quieres quitar a ${p.display_name} de todas sus clases? Perderá su plaza (la cuenta y su historial siguen existiendo).`,
      )
    )
      return;
    const { error: delErr } = await sb.from('student_groups').delete().eq('student_id', p.id);
    if (delErr) {
      alert('No se ha podido quitar: ' + delErr.message);
      return;
    }
    const { error: updErr } = await sb
      .from('profiles')
      .update({
        group_id: null,
        enrollment_mode: 'fixed',
      })
      .eq('id', p.id);
    if (updErr) {
      alert('No se ha podido quitar: ' + updErr.message);
      return;
    }
    onSaved();
  }
  async function markAnnualPaid() {
    const amount = parseFloat(annualAmount);
    if (!amount || amount <= 0) {
      setAnnualMsg('Indica el importe total pagado.');
      return;
    }
    const { error: planError } = await sb
      .from('profiles')
      .update({
        payment_type: 'annual',
      })
      .eq('id', p.id)
      .select();
    if (planError) {
      setAnnualMsg('❌ No se pudo guardar el plan anual: ' + planError.message);
      return;
    }
    const due = computeDueMonth(p, myPayments);
    if (!due) {
      setAnnualMsg(
        'Este alumno/a ya tiene todo el curso pagado — no hay ningún mes pendiente al que aplicar esto.',
      );
      return;
    }
    const months = monthsForPlan('annual', due.year, due.month);
    const rows = months.map((m, i) => ({
      student_id: p.id,
      year: m.year,
      month: m.month,
      status: 'validated',
      amount: i === 0 ? amount : 0,
      validated_date: todayISO,
      upload_date: todayISO,
      filename: 'Pago manual (dirección)',
    }));
    const { error } = await sb.from('payments').upsert(rows, {
      onConflict: 'student_id,year,month',
    });
    if (error) {
      setAnnualMsg('❌ ' + error.message);
      return;
    }
    setAnnualMsg(`✅ Curso completo marcado como pagado (${MN[due.month]}-jun).`);
    onSaved();
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3
          style={{
            marginTop: 0,
          }}
        >
          Editar datos de {p.display_name}
        </h3>
        <Field label="Nombre completo del alumno/a">
          <input
            value={f.display_name}
            onChange={(e) =>
              setF({
                ...f,
                display_name: e.target.value,
              })
            }
          />
        </Field>
        <Field label="Fecha de nacimiento del alumno/a">
          <DateInputES
            value={f.birthdate}
            onChange={(v) =>
              setF({
                ...f,
                birthdate: v,
              })
            }
          />
        </Field>
        {age !== null && (
          <p
            style={{
              fontSize: 12,
              color: 'var(--gris)',
              marginTop: -6,
            }}
          >
            Edad calculada: {age} años {isMinor ? '(menor de edad)' : '(adulto)'}
          </p>
        )}
        <Field label="Nombre del adulto responsable (si es menor)">
          <input
            value={f.guardian_name}
            onChange={(e) =>
              setF({
                ...f,
                guardian_name: e.target.value,
              })
            }
          />
        </Field>
        <Field label="Teléfono de contacto">
          <input
            value={f.guardian_phone}
            onChange={(e) =>
              setF({
                ...f,
                guardian_phone: e.target.value,
              })
            }
          />
        </Field>
        <Field label="Email de contacto">
          <input
            value={f.guardian_email}
            onChange={(e) =>
              setF({
                ...f,
                guardian_email: e.target.value,
              })
            }
          />
        </Field>
        <Field
          label={`Primer mes de pago (clase: ${currentGroup ? currentGroup.name + ' — empieza ' + currentGroup.start_date : 'sin clase fija'})`}
        >
          <div className="row">
            <select
              value={f.enrollment_start_month}
              onChange={(e) => setF({ ...f, enrollment_start_month: e.target.value })}
            >
              <option value="">— Mes —</option>
              {MN.slice(1).map((m, i) => (
                <option key={i + 1} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
            <select
              value={f.enrollment_start_year}
              onChange={(e) => setF({ ...f, enrollment_start_year: e.target.value })}
            >
              <option value="">— Año —</option>
              {[COURSE_START_YEAR, COURSE_START_YEAR + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </Field>
        <Field label="Matrícula (€) — vacío = sin definir; 0 = exenta">
          <div className="row" style={{ alignItems: 'center' }}>
            <input
              type="number"
              value={f.enrollment_fee}
              onChange={(e) => setF({ ...f, enrollment_fee: e.target.value })}
            />
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
              <input
                type="checkbox"
                checked={f.enrollment_fee_paid}
                onChange={(e) => setF({ ...f, enrollment_fee_paid: e.target.checked })}
              />
              Ya pagada
            </label>
          </div>
        </Field>
        {err && <div className="err">{err}</div>}
        <div
          style={{
            background: 'var(--fondo)',
            borderRadius: 10,
            padding: 10,
            marginTop: 12,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              fontWeight: 700,
              fontSize: 13,
              marginBottom: 6,
            }}
          >
            Clases asignadas
          </div>
          <div
            style={{
              fontSize: 13,
              marginBottom: 8,
            }}
          >
            {currentGroup ? (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '4px 0',
                }}
              >
                <span>
                  {currentGroup.name} · {DNF[currentGroup.day - 1]} {currentGroup.time_start}-
                  {currentGroup.time_end} · {currentGroup.teacher}{' '}
                  <span className="badge badge-ok" style={{ marginLeft: 6 }}>
                    principal
                  </span>
                </span>
                <button
                  className="btn-ghost"
                  style={{ padding: '3px 8px', fontSize: 11 }}
                  onClick={() => removeAnyClassCEO(currentGroup.id, currentGroup.name, true)}
                >
                  Quitar
                </button>
              </div>
            ) : p.enrollment_mode === 'flex' ? (
              <div>Suscripción flexible (sin grupo fijo)</div>
            ) : (
              <div>Sin clase principal asignada</div>
            )}
            {extraClasses.map((row) => {
              const g = (allGroups || []).find((gg) => gg.id === row.group_id);
              if (!g) return null;
              return (
                <div
                  key={row.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '4px 0',
                  }}
                >
                  <span>
                    {g.name} · {DNF[g.day - 1]} {g.time_start}-{g.time_end} · {g.teacher}{' '}
                    <span
                      className="badge"
                      style={{ marginLeft: 6, background: 'var(--fondo)', color: 'var(--gris)' }}
                    >
                      extra
                    </span>
                  </span>
                  <button
                    className="btn-ghost"
                    style={{ padding: '3px 8px', fontSize: 11 }}
                    onClick={() => removeAnyClassCEO(g.id, g.name, false)}
                  >
                    Quitar
                  </button>
                </div>
              );
            })}
          </div>
          {!changingGroup ? (
            <div
              className="row"
              style={{
                gap: 8,
              }}
            >
              <button className="btn-ghost" onClick={() => setChangingGroup(true)}>
                Cambiar de clase principal
              </button>
              {(p.group_id || p.enrollment_mode === 'flex' || extraClasses.length > 0) && (
                <button className="btn-danger" onClick={removeFromClasses}>
                  Quitar de todas sus clases
                </button>
              )}
            </div>
          ) : (
            <div>
              <WeeklyTimetable
                groups={(allGroups || []).filter((g) => g.id !== p.group_id)}
                profiles={[]}
                onSelect={setNewGroupChoice}
                selectedId={newGroupChoice?.id}
              />
              {newGroupChoice && (
                <div
                  className="ok"
                  style={{
                    marginTop: 6,
                  }}
                >
                  Nueva clase: {newGroupChoice.name} · {DNF[newGroupChoice.day - 1]}{' '}
                  {newGroupChoice.time_start}-{newGroupChoice.time_end}
                </div>
              )}
              <div
                className="row"
                style={{
                  marginTop: 8,
                }}
              >
                <button
                  className="btn-ghost"
                  onClick={() => {
                    setChangingGroup(false);
                    setNewGroupChoice(null);
                  }}
                >
                  Cancelar
                </button>
                <button
                  className="btn-primary"
                  disabled={!newGroupChoice}
                  onClick={confirmChangeGroup}
                >
                  Confirmar cambio
                </button>
              </div>
            </div>
          )}
          {groupMsg && (
            <p
              style={{
                fontSize: 12,
                marginTop: 6,
              }}
            >
              {groupMsg}
            </p>
          )}
        </div>
        <RecoveryManagerForCEO
          studentId={p.id}
          studentName={p.display_name}
          groups={allGroups || []}
        />
        <div
          style={{
            background: 'var(--fondo)',
            borderRadius: 10,
            padding: 10,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              fontWeight: 700,
              fontSize: 13,
              marginBottom: 6,
            }}
          >
            Marcar curso completo como pagado (sept-jun)
          </div>
          <div
            className="row"
            style={{
              gap: 8,
            }}
          >
            <input
              style={{
                flex: 1,
              }}
              type="number"
              placeholder="Importe total pagado (€)"
              value={annualAmount}
              onChange={(e) => setAnnualAmount(e.target.value)}
            />
            <button className="btn-secondary" onClick={markAnnualPaid}>
              Marcar pagado
            </button>
          </div>
          {annualMsg && (
            <p
              style={{
                fontSize: 12,
                marginTop: 6,
              }}
            >
              {annualMsg}
            </p>
          )}
        </div>
        <div
          style={{
            background: 'var(--fondo)',
            borderRadius: 10,
            padding: 10,
            marginTop: 12,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              fontWeight: 700,
              fontSize: 13,
              marginBottom: 6,
            }}
          >
            Bonos de clases
          </div>
          {passes.map((bp) => (
            <div
              key={bp.id}
              style={{
                fontSize: 12,
                marginBottom: 4,
              }}
            >
              {bp.pass_type === 'bono5' ? 'Bono 5' : 'Bono 10'} — {bp.sessions_used}/
              {bp.total_sessions} usadas · caduca {bp.valid_until}
            </div>
          ))}
          {passes.length === 0 && (
            <div
              style={{
                fontSize: 12,
                color: 'var(--gris)',
              }}
            >
              Sin bonos activos.
            </div>
          )}
          <div
            className="row"
            style={{
              marginTop: 8,
              gap: 6,
            }}
          >
            <select value={newPassType} onChange={(e) => setNewPassType(e.target.value)}>
              <option value="bono5">Bono 5 sesiones (85€)</option>
              <option value="bono10">Bono 10 sesiones (160€)</option>
            </select>
            <button className="btn-secondary" disabled={addingPass} onClick={addPass}>
              {addingPass ? 'Asignando…' : '+ Asignar bono'}
            </button>
          </div>
        </div>
        <div className="row">
          <button className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" disabled={saving} onClick={save}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
        <button
          className="btn-secondary"
          style={{ width: '100%', marginTop: 10 }}
          onClick={() => setManagingSessions(true)}
        >
          🔁 Gestionar sus clases y recuperaciones
        </button>
        <button
          className="btn-secondary"
          style={{ width: '100%', marginTop: 10 }}
          onClick={() => setViewingHistory(true)}
        >
          📜 Ver historial de pagos
        </button>
        <button
          className="btn-secondary"
          style={{ width: '100%', marginTop: 8 }}
          onClick={() => setEditingPayments(true)}
        >
          ✏️ Corregir pagos mes a mes
        </button>
        {(p.payment_type || 'monthly') === 'monthly' ? (
          <FeeAdjustmentsEditor kind="student" studentId={p.id} />
        ) : null}
        <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid #EEF2F8' }}>
          <button
            className="btn-ghost"
            style={{ color: 'var(--rojo)', width: '100%' }}
            disabled={deleting}
            onClick={deleteForever}
          >
            {deleting ? 'Borrando…' : '🗑️ Eliminar esta cuenta definitivamente'}
          </button>
        </div>
        {viewingHistory && (
          <div className="modal-bg" onClick={() => setViewingHistory(false)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <PaymentHistoryView student={p} />
              <button
                className="btn-ghost"
                style={{ width: '100%', marginTop: 10 }}
                onClick={() => setViewingHistory(false)}
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
        {editingPayments && (
          <PaymentEditorModal
            student={p}
            onChanged={() => setPaymentsChanged(true)}
            onClose={() => {
              setEditingPayments(false);
              if (paymentsChanged) onSaved();
            }}
          />
        )}
        {managingSessions && (
          <ManageStudentSessionsModal
            student={p}
            groups={allGroups}
            onClose={() => setManagingSessions(false)}
          />
        )}
      </div>
    </div>
  );
}
