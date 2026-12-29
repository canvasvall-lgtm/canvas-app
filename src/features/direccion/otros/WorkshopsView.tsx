import { useEffect, useState } from 'react';
import { sbDeleteChecked } from '../../../core/data/queries';
import { openReceipt } from '../../../core/data/receipts';
import { sb } from '../../../core/supabase';
import { todayISO } from '../../../domain/dates';
import { safeFileName } from '../../../domain/files';
import { roundMoney } from '../../../domain/money';
import { TEACHERS } from '../../../domain/teachers';
import { Field } from '../../../shared/Field';

export function WorkshopsView() {
  const [workshops, setWorkshops] = useState([]);
  const [regs, setRegs] = useState([]);
  const [editing, setEditing] = useState(null);
  const [savingWorkshop, setSavingWorkshop] = useState(false);
  const [viewingRegs, setViewingRegs] = useState(null);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [showOld, setShowOld] = useState(false);
  const [addingRegFor, setAddingRegFor] = useState(null);
  const [newReg, setNewReg] = useState<any>({
    student_name: '',
    phone: '',
    payment_method: 'transferencia',
    amount: '',
  });
  const [editingAmountId, setEditingAmountId] = useState(null);
  const [editingAmountValue, setEditingAmountValue] = useState('');
  function load() {
    sb.from('workshops')
      .select('*')
      .order('start_date')
      .then(({ data }) => setWorkshops(data || []));
    sb.from('workshop_registrations')
      .select('*')
      .then(({ data }) => setRegs(data || []));
  }
  useEffect(load, []);
  async function deleteWorkshop(w) {
    const wRegs = regs.filter((r) => r.workshop_id === w.id);
    const regsNote =
      wRegs.length > 0 ? `\n\nTiene ${wRegs.length} inscrito(s) — se borrarán también.` : '';
    if (
      !window.confirm(
        `¿Borrar el taller "${w.name}" por completo? No se puede deshacer.${regsNote}`,
      )
    )
      return;
    if (wRegs.length > 0) {
      const { error: regErr } = await sb
        .from('workshop_registrations')
        .delete()
        .eq('workshop_id', w.id);
      if (regErr) {
        alert('No se han podido borrar sus inscritos: ' + regErr.message);
        return;
      }
    }
    const { error } = await sbDeleteChecked(sb.from('workshops').delete().eq('id', w.id));
    if (error) {
      alert('No se ha podido borrar el taller: ' + error.message);
      return;
    }
    load();
  }
  async function save(w) {
    if (savingWorkshop) return; // evita guardar dos veces si se pulsa el botón varias veces seguidas
    setSavingWorkshop(true);
    const { _pickingOtherTeacher, ...row } = w;
    const { error } = w.id
      ? await sb.from('workshops').update(row).eq('id', w.id)
      : await sb.from('workshops').insert(row);
    setSavingWorkshop(false);
    if (error) {
      alert('No se ha podido guardar: ' + error.message);
      return;
    }
    setEditing(null);
    load();
  }
  function startEditAmount(r) {
    setEditingAmountId(r.id);
    setEditingAmountValue(String(r.amount || 0));
  }
  async function confirmValidate(r) {
    const amt = parseFloat(editingAmountValue);
    if (isNaN(amt) || amt < 0) {
      alert('Indica un importe válido.');
      return;
    }
    const { error } = await sb
      .from('workshop_registrations')
      .update({
        amount: amt,
        status: 'validated',
      })
      .eq('id', r.id);
    if (error) {
      alert('No se ha podido validar: ' + error.message);
      return;
    }
    setEditingAmountId(null);
    load();
  }
  async function saveAmountOnly(r) {
    const amt = parseFloat(editingAmountValue);
    if (isNaN(amt) || amt < 0) {
      alert('Indica un importe válido.');
      return;
    }
    const { error } = await sb
      .from('workshop_registrations')
      .update({
        amount: amt,
      })
      .eq('id', r.id);
    if (error) {
      alert('No se ha podido guardar el importe: ' + error.message);
      return;
    }
    setEditingAmountId(null);
    load();
  }
  async function removeReg(r) {
    if (!window.confirm(`¿Quitar a ${r.student_name} de este taller?`)) return;
    const { error } = await sbDeleteChecked(
      sb.from('workshop_registrations').delete().eq('id', r.id),
    );
    if (error) {
      alert('No se ha podido quitar: ' + error.message);
      return;
    }
    load();
  }
  async function viewProof(path) {
    await openReceipt(['workshop_receipts', 'workshop_recepits'], path);
  }
  async function uploadPoster(file) {
    if (!file) return;
    setUploadingPoster(true);
    const path = `${Date.now()}-${safeFileName(file.name)}`;
    const { error } = await sb.storage.from('workshop-posters').upload(path, file);
    setUploadingPoster(false);
    if (error) {
      alert('Error al subir el cartel: ' + error.message);
      return;
    }
    const { data } = sb.storage.from('workshop-posters').getPublicUrl(path);
    setEditing((e) => ({
      ...e,
      poster_path: data.publicUrl,
    }));
  }
  function startAddingReg(w) {
    setAddingRegFor(w.id);
    setNewReg({
      student_name: '',
      phone: '',
      payment_method: 'transferencia',
      amount: w.total_price || '',
      status: 'validated',
    });
  }
  async function saveManualReg(w) {
    if (!newReg.student_name.trim()) {
      alert('Indica el nombre.');
      return;
    }
    const { error } = await sb.from('workshop_registrations').insert({
      workshop_id: w.id,
      student_name: newReg.student_name.trim(),
      phone: newReg.phone.trim() || null,
      payment_method: newReg.payment_method,
      amount: parseFloat(newReg.amount) || 0,
      status: newReg.status,
    });
    if (error) {
      alert('No se ha podido añadir: ' + error.message);
      return;
    }
    setAddingRegFor(null);
    load();
  }
  const PAYMENT_METHOD_LABELS = {
    transferencia: 'Transferencia',
    efectivo: 'Efectivo',
    bono: 'Bono regalo CANVAS',
    groupon: 'Groupon',
    offerplan: 'Offerplan',
  };
  const isOld = (w) => w.end_date < todayISO;
  const activeWorkshops = workshops.filter((w) => !isOld(w));
  const oldWorkshops = workshops.filter(isOld);
  function regRow(r) {
    const isEditingAmount = editingAmountId === r.id;
    return (
      <div
        key={r.id}
        style={{
          padding: '6px 0',
          borderBottom: '1px solid #EEF2F8',
          fontSize: 13,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>
            {r.student_name} · {r.phone || 'sin teléfono'} ·{' '}
            {PAYMENT_METHOD_LABELS[r.payment_method] || r.payment_method} · <b>{r.amount}€</b>
          </span>
          <span
            className="row"
            style={{
              gap: 6,
            }}
          >
            {r.status === 'validated' ? (
              <span className="badge badge-ok">Pagado</span>
            ) : r.status === 'uploaded' ? (
              <span className="badge badge-warn">Justif. subido</span>
            ) : (
              <span className="badge badge-bad">Pendiente</span>
            )}
            {r.file_path && (
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  viewProof(r.file_path);
                }}
              >
                Ver justif.
              </a>
            )}
            {!isEditingAmount && (
              <button
                className="btn-ghost"
                style={{
                  padding: '2px 8px',
                  fontSize: 11,
                }}
                onClick={() => startEditAmount(r)}
              >
                {r.status !== 'validated' ? 'Validar' : 'Editar importe'}
              </button>
            )}
            <button
              className="btn-ghost"
              style={{
                padding: '2px 8px',
                fontSize: 11,
                color: 'var(--rojo)',
              }}
              onClick={() => removeReg(r)}
            >
              Quitar
            </button>
          </span>
        </div>
        {isEditingAmount && (
          <div
            style={{
              marginTop: 6,
              background: 'var(--fondo)',
              borderRadius: 8,
              padding: 8,
            }}
          >
            <label
              style={{
                fontSize: 12,
                fontWeight: 700,
                display: 'block',
                marginBottom: 4,
              }}
            >
              Importe real que ha pagado (€)
            </label>
            <div
              className="row"
              style={{
                gap: 6,
                alignItems: 'center',
              }}
            >
              <input
                type="number"
                style={{
                  width: 90,
                }}
                value={editingAmountValue}
                onChange={(e) => setEditingAmountValue(e.target.value)}
              />
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                }}
                onClick={() => setEditingAmountId(null)}
              >
                Cancelar
              </button>
              {r.status !== 'validated' && (
                <button
                  className="btn-primary"
                  style={{
                    padding: '3px 8px',
                    fontSize: 11,
                  }}
                  onClick={() => confirmValidate(r)}
                >
                  Confirmar y validar
                </button>
              )}
              {r.status === 'validated' && (
                <button
                  className="btn-primary"
                  style={{
                    padding: '3px 8px',
                    fontSize: 11,
                  }}
                  onClick={() => saveAmountOnly(r)}
                >
                  Guardar importe
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
  function workshopCard(w) {
    const wRegs = regs.filter((r) => r.workshop_id === w.id);
    const old = isOld(w);
    return (
      <div
        key={w.id}
        className="card"
        style={{
          marginBottom: 10,
          opacity: old ? 0.65 : 1,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          {w.poster_path && (
            <img
              src={w.poster_path}
              alt=""
              style={{
                width: 56,
                height: 56,
                objectFit: 'cover',
                borderRadius: 8,
                flexShrink: 0,
              }}
            />
          )}
          <div
            style={{
              flex: 1,
            }}
          >
            <b>{w.name}</b>{' '}
            {old && (
              <span
                className="badge"
                style={{
                  background: '#eee',
                  color: 'var(--gris)',
                  fontSize: 10,
                  marginLeft: 4,
                }}
              >
                ANTIGUO
              </span>
            )}{' '}
            · {w.type} · {w.start_date} → {w.end_date} · {w.teacher || '—'} · {w.total_price}€
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn-ghost" onClick={() => setEditing(w)}>
              Editar
            </button>
            <button
              className="btn-ghost"
              style={{ color: 'var(--rojo)' }}
              onClick={() => deleteWorkshop(w)}
            >
              Borrar
            </button>
          </div>
        </div>
        <div
          style={{
            fontSize: 13,
            color: 'var(--gris)',
            marginTop: 4,
          }}
        >
          {wRegs.length} inscritos {w.max_students ? `/ ${w.max_students}` : ''} · Ingresos
          validados:{' '}
          <b>
            {wRegs.filter((r) => r.status === 'validated').reduce((s, r) => s + (r.amount || 0), 0)}
            €
          </b>
        </div>
        {(() => {
          const validatedTotal = wRegs
            .filter((r) => r.status === 'validated')
            .reduce((s, r) => s + (r.amount || 0), 0);
          const sharePct = w.revenue_share_pct != null ? w.revenue_share_pct : 0.75;
          const teacherShare = roundMoney(validatedTotal * sharePct);
          const canvasShare = roundMoney(validatedTotal - teacherShare);
          return (
            validatedTotal > 0 && (
              <div
                style={{
                  marginTop: 4,
                  fontSize: 12,
                  background: 'var(--fondo)',
                  borderRadius: 8,
                  padding: '6px 10px',
                  display: 'inline-block',
                }}
              >{`Balance: ${teacherShare}€ para ${w.teacher || 'la profesora'} (${Math.round(sharePct * 100)}%) · ${canvasShare}€ para CANVAS (${Math.round((1 - sharePct) * 100)}%)`}</div>
            )
          );
        })()}
        <button
          className="btn-ghost"
          style={{
            marginTop: 6,
            padding: '4px 10px',
            fontSize: 12,
          }}
          onClick={() => {
            setViewingRegs(viewingRegs === w.id ? null : w.id);
            setEditingAmountId(null);
          }}
        >
          {viewingRegs === w.id ? 'Cerrar' : 'Ver inscritos'}
        </button>
        {viewingRegs === w.id && (
          <div
            style={{
              marginTop: 10,
              borderTop: '1px solid #EEF2F8',
              paddingTop: 8,
            }}
          >
            {wRegs.length === 0 && (
              <div
                style={{
                  fontSize: 13,
                  color: 'var(--gris)',
                }}
              >
                Todavía no hay nadie inscrito.
              </div>
            )}
            {wRegs.map(regRow)}
            {addingRegFor === w.id ? (
              <div
                style={{
                  marginTop: 10,
                  background: 'var(--fondo)',
                  borderRadius: 10,
                  padding: 12,
                }}
              >
                <Field label="Nombre">
                  <input
                    value={newReg.student_name}
                    onChange={(e) =>
                      setNewReg({
                        ...newReg,
                        student_name: e.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Teléfono (opcional)">
                  <input
                    value={newReg.phone}
                    onChange={(e) =>
                      setNewReg({
                        ...newReg,
                        phone: e.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Forma de pago">
                  <select
                    value={newReg.payment_method}
                    onChange={(e) =>
                      setNewReg({
                        ...newReg,
                        payment_method: e.target.value,
                      })
                    }
                  >
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Importe (€)">
                  <input
                    type="number"
                    value={newReg.amount}
                    onChange={(e) =>
                      setNewReg({
                        ...newReg,
                        amount: e.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Estado del pago">
                  <select
                    value={newReg.status}
                    onChange={(e) =>
                      setNewReg({
                        ...newReg,
                        status: e.target.value,
                      })
                    }
                  >
                    <option value="validated">✅ Ya pagado</option>
                    <option value="pending">⏳ Falta pago</option>
                  </select>
                </Field>
                <div className="row">
                  <button className="btn-ghost" onClick={() => setAddingRegFor(null)}>
                    Cancelar
                  </button>
                  <button className="btn-primary" onClick={() => saveManualReg(w)}>
                    Añadir inscrito
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="btn-ghost"
                style={{
                  marginTop: 8,
                  padding: '4px 10px',
                  fontSize: 12,
                }}
                onClick={() => startAddingReg(w)}
              >
                + Añadir inscrito manualmente
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
  return (
    <div>
      <button
        className="btn-primary"
        style={{
          marginBottom: 12,
        }}
        onClick={() =>
          setEditing({
            name: '',
            type: 'taller',
            start_date: todayISO,
            end_date: todayISO,
            teacher: TEACHERS[0],
            price_per_day: null,
            total_price: 0,
            sibling_discount_pct: 5,
            max_students: 10,
            materials_cost: 0,
            poster_path: null,
          })
        }
      >
        + Nuevo taller/campamento
      </button>
      {activeWorkshops.length === 0 && (
        <div className="empty">No hay talleres activos ahora mismo.</div>
      )}
      {activeWorkshops.map(workshopCard)}
      {oldWorkshops.length > 0 && (
        <div
          style={{
            marginTop: 16,
          }}
        >
          <button className="btn-ghost" onClick={() => setShowOld((s) => !s)}>
            {showOld ? 'Ocultar' : 'Ver'} talleres antiguos ({oldWorkshops.length})
          </button>
          {showOld && (
            <div
              style={{
                marginTop: 10,
              }}
            >
              {oldWorkshops.map(workshopCard)}
            </div>
          )}
        </div>
      )}
      {editing && (
        <div className="modal-bg" onClick={() => setEditing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3
              style={{
                marginTop: 0,
              }}
            >
              {editing.id ? 'Editar' : 'Nuevo'} taller/campamento
            </h3>
            <Field label="Cartel del taller (imagen)">
              {editing.poster_path && (
                <img
                  src={editing.poster_path}
                  alt=""
                  style={{
                    width: '100%',
                    maxHeight: 160,
                    objectFit: 'cover',
                    borderRadius: 8,
                    marginBottom: 6,
                  }}
                />
              )}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => uploadPoster(e.target.files[0])}
              />
              {uploadingPoster && (
                <span
                  style={{
                    fontSize: 12,
                    color: 'var(--gris)',
                  }}
                >
                  Subiendo…
                </span>
              )}
            </Field>
            <Field label="Nombre">
              <input
                value={editing.name}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    name: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Tipo">
              <select
                value={editing.type}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    type: e.target.value,
                  })
                }
              >
                <option value="taller">Taller</option>
                <option value="campamento">Campamento</option>
              </select>
            </Field>
            <div className="row">
              <div className="col">
                <Field label="Fecha inicio">
                  <input
                    type="date"
                    value={editing.start_date}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        start_date: e.target.value,
                      })
                    }
                  />
                </Field>
              </div>
              <div className="col">
                <Field label="Fecha fin">
                  <input
                    type="date"
                    value={editing.end_date}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        end_date: e.target.value,
                      })
                    }
                  />
                </Field>
              </div>
            </div>
            <Field label="Profesora">
              <select
                value={
                  editing._pickingOtherTeacher ||
                  (editing.teacher && ![...TEACHERS, 'Laura'].includes(editing.teacher))
                    ? '__otra__'
                    : editing.teacher || ''
                }
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    teacher: e.target.value === '__otra__' ? '' : e.target.value,
                    _pickingOtherTeacher: e.target.value === '__otra__',
                  })
                }
              >
                <option value="">—</option>
                {[...TEACHERS, 'Laura'].map((t) => (
                  <option key={t}>{t}</option>
                ))}
                <option value="__otra__">Otra…</option>
              </select>
              {((editing.teacher && ![...TEACHERS, 'Laura'].includes(editing.teacher)) ||
                editing._pickingOtherTeacher) && (
                <input
                  style={{ marginTop: 6 }}
                  placeholder="Nombre de la profesora"
                  value={editing.teacher || ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      teacher: e.target.value,
                      _pickingOtherTeacher: true,
                    })
                  }
                />
              )}
            </Field>
            <div className="row">
              <div className="col">
                <Field label="Precio total (€)">
                  <input
                    type="number"
                    value={editing.total_price}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        total_price: parseFloat(e.target.value),
                      })
                    }
                  />
                </Field>
              </div>
              <div className="col">
                <Field label="Descuento hermanos (%)">
                  <input
                    type="number"
                    value={editing.sibling_discount_pct}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        sibling_discount_pct: parseFloat(e.target.value),
                      })
                    }
                  />
                </Field>
              </div>
            </div>
            <Field label="Comisión de la profesora sobre lo validado (%) — por defecto 75%">
              <input
                type="number"
                value={
                  editing.revenue_share_pct != null
                    ? Math.round(editing.revenue_share_pct * 100)
                    : 75
                }
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    revenue_share_pct: parseFloat(e.target.value) / 100,
                  })
                }
              />
            </Field>
            <div className="row">
              <div className="col">
                <Field label="Plazas máx.">
                  <input
                    type="number"
                    value={editing.max_students || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        max_students: parseInt(e.target.value) || null,
                      })
                    }
                  />
                </Field>
              </div>
              <div className="col">
                <Field label="Coste materiales (€)">
                  <input
                    type="number"
                    value={editing.materials_cost}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        materials_cost: parseFloat(e.target.value),
                      })
                    }
                  />
                </Field>
              </div>
            </div>
            <div className="row">
              <button className="btn-ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button
                className="btn-primary"
                disabled={savingWorkshop}
                onClick={() => save(editing)}
              >
                {savingWorkshop ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
