import * as React from 'react';
import { useState } from 'react';
import { sbDeleteChecked, sbUpdateChecked } from '../../core/data/queries';
import { sb } from '../../core/supabase';
import { DNF } from '../../domain/dates';
import { ageWarningForGroup } from '../../domain/groups';
import { DateInputES } from '../../shared/DateInputES';
import { Field } from '../../shared/Field';
import { WeeklyTimetable } from '../comun/WeeklyTimetable';

export function FamilyManagementView({
  profile,
  allGroups,
  myGroupIds,
  familyMembers,
  reloadFamily,
}) {
  const [adding, setAdding] = useState(false);
  const [changingId, setChangingId] = useState(null);
  const [newGroupChoice, setNewGroupChoice] = useState(null);
  const [f, setF] = useState({
    display_name: '',
    birthdate: '',
    group_id: '',
  });
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  async function addMember() {
    if (!f.display_name.trim()) {
      setMsg('Indica el nombre completo.');
      return;
    }
    if (!f.group_id) {
      setMsg('Elige una clase.');
      return;
    }
    const g = allGroups.find((gg) => String(gg.id) === String(f.group_id));
    if (!g) {
      setMsg('Clase no válida.');
      return;
    }
    const yaExiste = familyMembers.some(
      (fm) =>
        fm.display_name.trim().toLowerCase() === f.display_name.trim().toLowerCase() &&
        fm.group_id === g.id,
    );
    if (yaExiste) {
      if (
        !window.confirm(
          `Ya tienes a ${f.display_name.trim()} apuntado/a en esta misma clase — ¿seguro que quieres añadirlo/a otra vez? Esto duplicaría la cuota.`,
        )
      )
        return;
    }
    setSaving(true);
    setMsg('');
    const { error } = await sb.from('family_members').insert({
      parent_id: profile.id,
      display_name: f.display_name.trim(),
      birthdate: f.birthdate || null,
      group_id: g.id,
      fee: g.fee,
    });
    setSaving(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setF({
      display_name: '',
      birthdate: '',
      group_id: '',
    });
    setAdding(false);
    reloadFamily();
  }
  async function removeMember(fm) {
    if (
      !window.confirm(
        `¿Seguro que quieres quitar a ${fm.display_name} de tu cuenta? Perderá su plaza en ${allGroups.find((g) => g.id === fm.group_id)?.name || 'su clase'}.`,
      )
    )
      return;
    const { error } = await sbDeleteChecked(sb.from('family_members').delete().eq('id', fm.id));
    if (error) {
      alert('No se ha podido quitar: ' + error.message);
      return;
    }
    reloadFamily();
  }
  async function confirmChangeGroup(fm) {
    if (!newGroupChoice) return;
    if (
      !(await sbUpdateChecked(
        sb
          .from('family_members')
          .update({
            group_id: newGroupChoice.id,
            fee: newGroupChoice.fee,
          })
          .eq('id', fm.id),
        'cambiar de clase',
      ))
    )
      return;
    setChangingId(null);
    setNewGroupChoice(null);
    reloadFamily();
  }
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
      }}
    >
      <h3
        style={{
          marginTop: 0,
        }}
      >
        👨‍👩‍👧 Mi familia
      </h3>
      <p
        style={{
          fontSize: 13,
          color: 'var(--gris)',
        }}
      >
        Si vienes con tu hijo/a (o alguien de tu familia que no tiene su propio email), puedes darle
        de alta aquí — gestionáis todo desde tu misma cuenta, y pagáis juntos en un único
        justificante, con el descuento por varias clases ya incluido. Esta sección es independiente
        de tu propia clase: cada familiar tiene aquí su propio "Quitar" y "Cambiar clase".
      </p>
      {familyMembers.map((fm) => {
        const g = allGroups.find((gg) => gg.id === fm.group_id);
        const w = g ? ageWarningForGroup(fm.birthdate, g) : null;
        const isChanging = changingId === fm.id;
        return (
          <div key={fm.id}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 0',
                borderBottom: w || isChanging ? 'none' : '1px solid #EEF2F8',
              }}
            >
              <div
                style={{
                  fontSize: 14,
                }}
              >
                <b>{fm.display_name}</b>
                {g && ` — ${g.name} · ${DNF[g.day - 1]} ${g.time_start}-${g.time_end}`}
                {fm.fee != null && (
                  <span
                    style={{
                      color: 'var(--gris)',
                    }}
                  >
                    {' '}
                    ({fm.fee}€/mes)
                  </span>
                )}
              </div>
              <div
                className="row"
                style={{
                  gap: 6,
                }}
              >
                <button
                  className="btn-ghost"
                  style={{
                    padding: '4px 10px',
                    fontSize: 12,
                  }}
                  onClick={() => {
                    setChangingId(isChanging ? null : fm.id);
                    setNewGroupChoice(null);
                  }}
                >
                  {isChanging ? 'Cerrar' : 'Cambiar clase'}
                </button>
                <button
                  className="btn-ghost"
                  style={{
                    padding: '4px 10px',
                    fontSize: 12,
                  }}
                  onClick={() => removeMember(fm)}
                >
                  Quitar
                </button>
              </div>
            </div>
            {w && (
              <div
                style={{
                  background: '#FCE7E7',
                  border: '2px solid var(--rojo)',
                  borderRadius: 8,
                  padding: 8,
                  marginBottom: 8,
                  fontSize: 12,
                  color: 'var(--rojo)',
                }}
              >
                {w}
              </div>
            )}
            {isChanging && (
              <div
                style={{
                  background: 'var(--fondo)',
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 10,
                }}
              >
                <Field label={`Nueva clase para ${fm.display_name}`}>
                  <WeeklyTimetable
                    groups={allGroups.filter((gg) => gg.id !== fm.group_id)}
                    profiles={[]}
                    onSelect={setNewGroupChoice}
                    selectedId={newGroupChoice?.id}
                  />
                </Field>
                {newGroupChoice &&
                  (() => {
                    const warn = ageWarningForGroup(fm.birthdate, newGroupChoice);
                    return (
                      <React.Fragment>
                        <div
                          className="ok"
                          style={{
                            marginTop: 6,
                          }}
                        >
                          Nueva clase: {newGroupChoice.name} · {DNF[newGroupChoice.day - 1]}{' '}
                          {newGroupChoice.time_start}-{newGroupChoice.time_end}
                        </div>
                        {warn && (
                          <div
                            style={{
                              marginTop: 6,
                              background: '#FCE7E7',
                              border: '2px solid var(--rojo)',
                              borderRadius: 8,
                              padding: 10,
                              fontSize: 13,
                              color: 'var(--rojo)',
                            }}
                          >
                            {warn}
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })()}
                <div
                  className="row"
                  style={{
                    marginTop: 8,
                  }}
                >
                  <button
                    className="btn-ghost"
                    onClick={() => {
                      setChangingId(null);
                      setNewGroupChoice(null);
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    className="btn-primary"
                    disabled={!newGroupChoice}
                    onClick={() => confirmChangeGroup(fm)}
                  >
                    Confirmar cambio
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      {!adding ? (
        <button
          className="btn-ghost"
          style={{
            marginTop: 10,
          }}
          onClick={() => setAdding(true)}
        >
          + Añadir un familiar
        </button>
      ) : (
        <div
          style={{
            marginTop: 10,
            background: 'var(--fondo)',
            borderRadius: 10,
            padding: 12,
          }}
        >
          <Field label="Nombre completo">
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
          <Field label="Fecha de nacimiento (la del familiar que das de alta, no la tuya)">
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
          <Field label="Clase (toca sobre el horario)">
            <WeeklyTimetable
              groups={allGroups}
              profiles={[]}
              onSelect={(g) =>
                setF({
                  ...f,
                  group_id: g.id,
                })
              }
              selectedId={f.group_id}
            />
            {f.group_id &&
              (() => {
                const g = allGroups.find((gg) => String(gg.id) === String(f.group_id));
                if (!g) return null;
                const warn = ageWarningForGroup(f.birthdate, g);
                return (
                  <React.Fragment>
                    <div
                      className="ok"
                      style={{
                        marginTop: 6,
                      }}
                    >
                      Has elegido: {g.name} · {DNF[g.day - 1]} {g.time_start}-{g.time_end}
                    </div>
                    {warn && (
                      <div
                        style={{
                          marginTop: 6,
                          background: '#FCE7E7',
                          border: '2px solid var(--rojo)',
                          borderRadius: 8,
                          padding: 10,
                          fontSize: 13,
                          color: 'var(--rojo)',
                        }}
                      >
                        {warn}
                      </div>
                    )}
                  </React.Fragment>
                );
              })()}
          </Field>
          {msg && (
            <p
              style={{
                fontSize: 13,
              }}
            >
              {msg}
            </p>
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
                setAdding(false);
                setMsg('');
              }}
            >
              Cancelar
            </button>
            <button className="btn-primary" disabled={saving} onClick={addMember}>
              {saving ? 'Guardando…' : 'Añadir'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
