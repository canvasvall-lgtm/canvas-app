import { useState } from 'react';
import { sbUpdateChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { DNF } from '../../../domain/dates';
import { TEACHERS } from '../../../domain/teachers';
import { Field } from '../../../shared/Field';
import { FeeAdjustmentsEditor } from '../../comun/FeeAdjustmentsEditor';
import { WeeklyTimetable } from '../../comun/WeeklyTimetable';
import { TeacherGroupCard } from '../../profesora/TeacherGroupCard';

export function GroupsView({ groups, profiles, extraEnrollments, familyMembers, reload }) {
  const [savingGroup, setSavingGroup] = useState(false);
  const [editing, setEditing] = useState(null);
  const [studentsText, setStudentsText] = useState('');
  async function save(g) {
    if (savingGroup) return;
    setSavingGroup(true);
    const legacyStudents = studentsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const registeredCount = profiles.filter(
      (p) => p.role === 'student' && p.group_id === g.id,
    ).length;
    const toSave = {
      ...g,
      students: legacyStudents,
      current_count: legacyStudents.length + registeredCount,
    };
    const { error } = g.id
      ? await sb.from('groups').update(toSave).eq('id', g.id)
      : await sb.from('groups').insert(toSave);
    setSavingGroup(false);
    if (error) {
      alert('No se ha podido guardar la clase: ' + error.message);
      return;
    }
    setEditing(null);
    reload();
  }
  function openEdit(g) {
    setStudentsText((g.students || []).join(', '));
    setEditing(g);
  }
  async function toggleActive(g) {
    const goingInactive = g.active !== false;
    if (
      goingInactive &&
      !window.confirm(
        `¿Cancelar "${g.name}" (${DNF[g.day - 1]} ${g.time_start})? Dejará de aparecer como clase activa (horario, reservas, pago a profesoras) pero su historial se conserva. Si tiene alumnos, recuerda reubicarlos primero.`,
      )
    )
      return;
    if (
      !(await sbUpdateChecked(
        sb.from('groups').update({ active: !goingInactive }).eq('id', g.id),
        goingInactive ? 'cancelar la clase' : 'reactivar la clase',
      ))
    )
      return;
    reload();
  }
  return (
    <div>
      <button
        className="btn-primary"
        style={{
          marginBottom: 12,
        }}
        onClick={() =>
          openEdit({
            name: '',
            day: 1,
            time_start: '17:00',
            time_end: '18:00',
            teacher: TEACHERS[0],
            level: '',
            fee: 50,
            students: [],
          })
        }
      >
        + Nueva clase
      </button>
      <div
        className="card"
        style={{
          marginBottom: 16,
        }}
      >
        <h4
          style={{
            marginTop: 0,
            color: 'var(--azul-oscuro)',
          }}
        >
          Horario semanal
        </h4>
        <WeeklyTimetable
          groups={groups.filter((g) => g.active !== false)}
          profiles={profiles}
          onSelect={openEdit}
        />
      </div>
      {DNF.map((dn, i) => (
        <div
          key={i}
          style={{
            marginBottom: 14,
          }}
        >
          <h4
            style={{
              color: 'var(--azul-oscuro)',
            }}
          >
            {dn}
          </h4>
          {groups
            .filter((g) => g.day === i + 1)
            .map((g) => (
              <TeacherGroupCard
                key={g.id}
                group={g}
                profiles={profiles}
                extraEnrollments={extraEnrollments}
                familyMembers={familyMembers}
                groups={groups}
                onEdit={() => openEdit(g)}
                isInactive={g.active === false}
                onToggleActive={() => toggleActive(g)}
              />
            ))}
        </div>
      ))}
      {editing && (
        <div className="modal-bg" onClick={() => setEditing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3
              style={{
                marginTop: 0,
              }}
            >
              {editing.id ? 'Editar clase' : 'Nueva clase'}
            </h3>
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
            <div className="row">
              <div className="col">
                <Field label="Día">
                  <select
                    value={editing.day}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        day: parseInt(e.target.value),
                      })
                    }
                  >
                    {DNF.map((d, i) => (
                      <option key={i} value={i + 1}>
                        {d}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="col">
                <Field label="Profesora">
                  <select
                    value={editing.teacher}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        teacher: e.target.value,
                      })
                    }
                  >
                    {TEACHERS.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>
            <div className="row">
              <div className="col">
                <Field label="Inicio">
                  <input
                    type="time"
                    value={editing.time_start}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        time_start: e.target.value,
                      })
                    }
                  />
                </Field>
              </div>
              <div className="col">
                <Field label="Fin">
                  <input
                    type="time"
                    value={editing.time_end}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        time_end: e.target.value,
                      })
                    }
                  />
                </Field>
              </div>
            </div>
            <Field label="Edad / nivel (se muestra en el horario, ej: '4-6 años')">
              <input
                value={editing.level || ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    level: e.target.value,
                  })
                }
              />
            </Field>
            <div className="row">
              <div className="col">
                <Field label="Edad mínima (para avisar si no encaja)">
                  <input
                    type="number"
                    value={editing.min_age || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        min_age: e.target.value ? parseInt(e.target.value) : null,
                      })
                    }
                  />
                </Field>
              </div>
              <div className="col">
                <Field label="Edad máxima">
                  <input
                    type="number"
                    value={editing.max_age || ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        max_age: e.target.value ? parseInt(e.target.value) : null,
                      })
                    }
                  />
                </Field>
              </div>
            </div>
            <div className="row">
              <div className="col">
                <Field label="Cuota mensual (€)">
                  <input
                    type="number"
                    value={editing.fee}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        fee: parseFloat(e.target.value),
                      })
                    }
                  />
                </Field>
              </div>
              <div className="col">
                <Field label="Plazas máximas">
                  <input
                    type="number"
                    value={editing.max_capacity || 8}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        max_capacity: parseInt(e.target.value),
                      })
                    }
                  />
                </Field>
              </div>
            </div>
            <Field label="Alumnos que no se han inscrito por la app (separados por coma)">
              <textarea
                rows={3}
                value={studentsText}
                onChange={(e) => setStudentsText(e.target.value)}
              />
            </Field>
            {editing.id ? (
              <FeeAdjustmentsEditor
                kind="group"
                groupId={editing.id}
                baseFee={parseFloat(editing.fee) || 0}
              />
            ) : null}
            <div className="row">
              <button className="btn-ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button className="btn-primary" disabled={savingGroup} onClick={() => save(editing)}>
                {savingGroup ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
