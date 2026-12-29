import { useState } from 'react';
import { sbUpdateChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { Field } from '../../../shared/Field';

export function BirthdayWorkshopTypesManager({ types, onChanged }) {
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  async function save() {
    if (saving) return;
    setSaving(true);
    const row = {
      name: editing.name,
      description: editing.description || null,
      duration_hours: editing.duration_hours ? parseFloat(editing.duration_hours) : null,
      price_tier1: parseFloat(editing.price_tier1) || 0,
      price_tier2: editing.price_tier2 !== '' ? parseFloat(editing.price_tier2) : null,
      price_tier3: editing.price_tier3 !== '' ? parseFloat(editing.price_tier3) : null,
      min_children: parseInt(editing.min_children) || 5,
      max_children: editing.max_children ? parseInt(editing.max_children) : 12,
      adolescent_supplement: parseFloat(editing.adolescent_supplement) || 0,
      active: editing.active !== false,
    };
    const { error } = editing.id
      ? await sb.from('birthday_workshop_types').update(row).eq('id', editing.id)
      : await sb.from('birthday_workshop_types').insert(row);
    setSaving(false);
    if (error) {
      alert('No se ha podido guardar: ' + error.message);
      return;
    }
    setEditing(null);
    onChanged();
  }
  async function toggleActive(t) {
    if (
      !(await sbUpdateChecked(
        sb
          .from('birthday_workshop_types')
          .update({
            active: !t.active,
          })
          .eq('id', t.id),
        'cambiar el estado del taller',
      ))
    )
      return;
    onChanged();
  }
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
      }}
    >
      <h4
        style={{
          marginTop: 0,
        }}
      >
        🎂 Tipos de taller de cumpleaños
      </h4>
      <p
        style={{
          fontSize: 12,
          color: 'var(--gris)',
          marginTop: -6,
        }}
      >
        Precio por niño, según el tramo de grupo (5-7 / 8-10 / 11-12 niños). Deja un tramo en blanco
        si ese taller no se ofrece con tanta gente.
      </p>
      {types.map((t) => (
        <div
          key={t.id}
          style={{
            padding: '6px 0',
            borderBottom: '1px solid #EEF2F8',
            fontSize: 13,
            opacity: t.active ? 1 : 0.5,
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
              <b>{t.name}</b> {t.duration_hours && `· ${t.duration_hours}h`}{' '}
              {!t.active && '(oculto)'}
            </span>
            <span
              className="row"
              style={{
                gap: 6,
              }}
            >
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                }}
                onClick={() =>
                  setEditing({
                    ...t,
                    price_tier1: t.price_tier1 ?? '',
                    price_tier2: t.price_tier2 ?? '',
                    price_tier3: t.price_tier3 ?? '',
                  })
                }
              >
                Editar
              </button>
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                }}
                onClick={() => toggleActive(t)}
              >
                {t.active ? 'Ocultar' : 'Mostrar'}
              </button>
            </span>
          </div>
          <div
            style={{
              color: 'var(--gris)',
            }}
          >
            5-7: {t.price_tier1 ?? '—'}€/niño · 8-10: {t.price_tier2 ?? '—'}€/niño · 11-12:{' '}
            {t.price_tier3 ?? '—'}€/niño
          </div>
        </div>
      ))}
      {!editing ? (
        <button
          className="btn-ghost"
          style={{
            marginTop: 10,
          }}
          onClick={() =>
            setEditing({
              name: '',
              description: '',
              duration_hours: 3,
              price_tier1: '',
              price_tier2: '',
              price_tier3: '',
              min_children: 5,
              max_children: 12,
              adolescent_supplement: 4,
              active: true,
            })
          }
        >
          + Añadir tipo de taller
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
          <Field label="Descripción (se ve en la web)">
            <input
              value={editing.description || ''}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  description: e.target.value,
                })
              }
            />
          </Field>
          <Field label="Duración (horas)">
            <input
              type="number"
              value={editing.duration_hours || ''}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  duration_hours: e.target.value,
                })
              }
            />
          </Field>
          <div className="row">
            <div className="col">
              <Field label="€/niño (5-7 niños)">
                <input
                  type="number"
                  value={editing.price_tier1}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      price_tier1: e.target.value,
                    })
                  }
                />
              </Field>
            </div>
            <div className="col">
              <Field label="€/niño (8-10 niños)">
                <input
                  type="number"
                  value={editing.price_tier2}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      price_tier2: e.target.value,
                    })
                  }
                  placeholder="vacío = no disponible"
                />
              </Field>
            </div>
            <div className="col">
              <Field label="€/niño (11-12 niños)">
                <input
                  type="number"
                  value={editing.price_tier3}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      price_tier3: e.target.value,
                    })
                  }
                  placeholder="vacío = no disponible"
                />
              </Field>
            </div>
          </div>
          <div className="row">
            <div className="col">
              <Field label="Mín. niños">
                <input
                  type="number"
                  value={editing.min_children}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      min_children: e.target.value,
                    })
                  }
                />
              </Field>
            </div>
            <div className="col">
              <Field label="Máx. niños">
                <input
                  type="number"
                  value={editing.max_children}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      max_children: e.target.value,
                    })
                  }
                />
              </Field>
            </div>
          </div>
          <Field label="Suplemento por adolescente (€, menú adolescente)">
            <input
              type="number"
              value={editing.adolescent_supplement}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  adolescent_supplement: e.target.value,
                })
              }
            />
          </Field>
          <div className="row">
            <button className="btn-ghost" onClick={() => setEditing(null)}>
              Cancelar
            </button>
            <button className="btn-primary" disabled={saving} onClick={save}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
