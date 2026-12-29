import { useEffect, useState } from 'react';
import { sbDeleteChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { BONO_PRICES } from '../../../domain/fees';
import { COURSE_END } from '../../../domain/settings';
import { Field } from '../../../shared/Field';

export function ManualCashPaymentModal({ onClose, onSaved }) {
  const [students, setStudents] = useState([]);
  const [passes, setPasses] = useState([]);
  const [validatedPasses, setValidatedPasses] = useState([]);
  const [onlyCash, setOnlyCash] = useState(false);
  const [filter, setFilter] = useState('');
  const [studentId, setStudentId] = useState('');
  const [otherName, setOtherName] = useState('');
  const [concept, setConcept] = useState('bono10');
  const [amount, setAmount] = useState(String(BONO_PRICES.bono10.price));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    sb.from('profiles')
      .select('id,display_name,role')
      .eq('role', 'student')
      .order('display_name')
      .then(({ data }) => setStudents(data || []));
    sb.from('flex_passes')
      .select('*')
      .neq('status', 'validated')
      .then(({ data }) => setPasses(data || []));
    sb.from('flex_passes')
      .select('*')
      .eq('status', 'validated')
      .then(({ data }) => setValidatedPasses(data || []));
  }, []);
  const filtered = students.filter(
    (st) => !filter.trim() || st.display_name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const isBono = concept === 'bono5' || concept === 'bono10';
  const chosen = students.find((st) => st.id === studentId) || null;
  const pendingPass =
    isBono && chosen
      ? passes.find((pp) => pp.student_id === chosen.id && pp.pass_type === concept)
      : null;
  const existingUnused =
    isBono && chosen
      ? validatedPasses.filter(
          (pp) =>
            pp.student_id === chosen.id &&
            pp.pass_type === concept &&
            (pp.sessions_used || 0) === 0,
        )
      : [];
  const alreadyHasActive = !pendingPass && existingUnused.length > 0;
  function changeConcept(c) {
    setConcept(c);
    if (c === 'bono5' || c === 'bono10') setAmount(String(BONO_PRICES[c].price));
  }
  async function save() {
    if (saving) return;
    setMsg('');
    const amt = parseFloat(String(amount).replace(',', '.'));
    if (!amt || amt <= 0) {
      setMsg('❌ Indica un importe válido.');
      return;
    }
    const personName = chosen ? chosen.display_name : otherName.trim();
    // Un bono sí necesita alumno/a con cuenta; un "otro cobro" (cumpleaños, taller, material…) puede ir sin nombre, solo con descripción
    if (isBono && !chosen) {
      setMsg(
        '❌ Un bono tiene que ir asociado a un alumno/a con cuenta en la app. Elígelo de la lista.',
      );
      return;
    }
    if (!isBono && !personName && !note.trim()) {
      setMsg(
        '❌ Escribe una descripción (por ejemplo «Cumpleaños 18 oct» o «Taller textil») o elige un alumno/a.',
      );
      return;
    }
    const label =
      concept === 'bono10'
        ? 'Bono 10 sesiones'
        : concept === 'bono5'
          ? 'Bono 5 sesiones'
          : note.trim() || 'Otro cobro';
    setSaving(true);
    const { data: led, error: ledErr } = await sb
      .from('cash_ledger')
      .insert({
        type: 'ingreso',
        amount: amt,
        created_by: 'dirección',
        note: personName
          ? `${personName} — ${label}${concept === 'otro' || !note.trim() ? '' : ' (' + note.trim() + ')'}`
          : label,
      })
      .select()
      .single();
    if (ledErr) {
      setSaving(false);
      setMsg('❌ No se ha podido anotar en caja: ' + ledErr.message);
      return;
    }
    if (isBono) {
      const info = BONO_PRICES[concept];
      let passErr = null;
      if (pendingPass) {
        const r = await sb
          .from('flex_passes')
          .update({ status: 'validated', payment_method: 'efectivo', price_paid: amt })
          .eq('id', pendingPass.id);
        passErr = r.error;
      } else if (alreadyHasActive) {
        if (!onlyCash) {
          if (led && led.id) await sb.from('cash_ledger').delete().eq('id', led.id);
          setSaving(false);
          setMsg(
            '❌ Esta alumna ya tiene un bono activo de este tipo sin usar. Marca la casilla "Solo anotar el cobro en caja" si lo que quieres es registrar el dinero, o cancela si fue un error. No se ha creado nada.',
          );
          return;
        }
        // Solo caja: dejamos el bono existente como está y anotamos el pago en él
        const r = await sb
          .from('flex_passes')
          .update({ payment_method: 'efectivo', price_paid: amt })
          .eq('id', existingUnused[0].id);
        passErr = r.error;
      } else {
        const r = await sb.from('flex_passes').insert({
          student_id: chosen.id,
          pass_type: concept,
          total_sessions: info.sessions,
          valid_until: COURSE_END,
          price_paid: amt,
          payment_method: 'efectivo',
          status: 'validated',
        });
        passErr = r.error;
      }
      if (passErr) {
        // Deshacemos el apunte de caja para no dejar el dinero contado sin bono
        if (led && led.id) await sbDeleteChecked(sb.from('cash_ledger').delete().eq('id', led.id));
        setSaving(false);
        setMsg(
          '❌ No se ha podido activar el bono: ' +
            passErr.message +
            '. No se ha anotado nada en caja.',
        );
        return;
      }
    }
    setSaving(false);
    onSaved(
      `✅ Registrado: ${personName ? personName + ' — ' : ''}${label}, ${amt}€ en efectivo${isBono ? (pendingPass ? ' (se ha validado su bono pendiente)' : alreadyHasActive ? ' (su bono ya existía: no se ha creado otro)' : ' (bono creado y activo)') : ''}.`,
    );
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ marginTop: 0 }}>➕ Registrar un cobro en efectivo</h3>
        <p style={{ fontSize: 12, color: 'var(--gris)', marginTop: -6 }}>
          Para cuando una profesora te dice que alguien ha pagado y no aparece en la lista de pagos
          habitual.
        </p>
        <Field label="Buscar alumno/a">
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Escribe parte del nombre…"
          />
        </Field>
        <Field label="Alumno/a">
          <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            <option value="">{filtered.length ? '— Elige —' : 'Sin resultados'}</option>
            {filtered.map((st) => (
              <option key={st.id} value={st.id}>
                {st.display_name}
              </option>
            ))}
          </select>
        </Field>
        {!isBono && !studentId && (
          <Field label="…o nombre de otra persona (sin cuenta, opcional)">
            <input
              value={otherName}
              onChange={(e) => setOtherName(e.target.value)}
              placeholder="Ej: Ana García"
            />
          </Field>
        )}
        <Field label="Concepto">
          <select value={concept} onChange={(e) => changeConcept(e.target.value)}>
            <option value="bono10">{'Bono 10 sesiones (' + BONO_PRICES.bono10.price + '€)'}</option>
            <option value="bono5">{'Bono 5 sesiones (' + BONO_PRICES.bono5.price + '€)'}</option>
            <option value="otro">Otro cobro (solo anota en caja)</option>
          </select>
        </Field>
        <Field label="Importe cobrado (€)">
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        {concept === 'otro' && (
          <Field label="Descripción">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej: cumpleaños 18 oct, taller textil, material…"
            />
          </Field>
        )}
        {concept === 'otro' && !studentId && (
          <p style={{ fontSize: 12, color: 'var(--gris)', marginTop: -4 }}>
            Para cobros puntuales sin alumno/a (cumpleaños, talleres, material…): basta con la
            descripción, el nombre es opcional.
          </p>
        )}
        {alreadyHasActive && (
          <div
            style={{
              fontSize: 12,
              background: '#FFF3D6',
              color: '#6a4b00',
              borderRadius: 8,
              padding: '8px 10px',
              marginBottom: 8,
            }}
          >
            ⚠️ {chosen.display_name} ya tiene {existingUnused.length} bono
            {existingUnused.length > 1 ? 's' : ''} de este tipo activo
            {existingUnused.length > 1 ? 's' : ''} y sin usar. Para no duplicarlo, solo podrás
            anotar el cobro en caja.
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6 }}>
              <input
                type="checkbox"
                checked={onlyCash}
                onChange={(e) => setOnlyCash(e.target.checked)}
              />
              Solo anotar el cobro en caja (el bono ya existe)
            </label>
          </div>
        )}
        {isBono && chosen && !alreadyHasActive && (
          <p style={{ fontSize: 12, color: pendingPass ? 'var(--verde)' : 'var(--gris)' }}>
            {pendingPass
              ? '✔ ' +
                chosen.display_name +
                ' ya tiene este bono pendiente de validar: se validará ese, sin crear otro.'
              : 'Se creará el bono ya validado y activo hasta fin de curso.'}
          </p>
        )}
        {msg && (
          <div
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--rojo)',
              background: '#FCE7E7',
              borderRadius: 8,
              padding: '8px 10px',
              marginBottom: 8,
            }}
          >
            {msg}
          </div>
        )}
        <div className="row">
          <button className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn-primary" disabled={saving} onClick={save}>
            {saving ? 'Guardando…' : 'Registrar cobro'}
          </button>
        </div>
      </div>
    </div>
  );
}
