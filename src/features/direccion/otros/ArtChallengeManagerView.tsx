import { useEffect, useState } from 'react';
import { sbDeleteChecked, sbUpdateChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { CM, CY, MN, todayISO } from '../../../domain/dates';
import { safeFileName } from '../../../domain/files';
import { Field } from '../../../shared/Field';

export function ArtChallengeManagerView() {
  const [months, setMonths] = useState([]);
  const [facts, setFacts] = useState([]);
  const [savingMonth, setSavingMonth] = useState(false);
  const [savingFact, setSavingFact] = useState(false);
  const [editingMonth, setEditingMonth] = useState(null);
  const [addingFactFor, setAddingFactFor] = useState(null);
  const [newFact, setNewFact] = useState({
    publish_date: todayISO,
    text: '',
    image_path: null,
  });
  const [uploadingImg, setUploadingImg] = useState(false);
  function load() {
    sb.from('art_challenge_months')
      .select('*')
      .order('id', {
        ascending: false,
      })
      .then(({ data }) => setMonths(data || []));
    sb.from('art_challenge_facts')
      .select('*')
      .order('publish_date')
      .then(({ data }) => setFacts(data || []));
  }
  useEffect(load, []);
  async function saveMonth() {
    if (savingMonth) return;
    setSavingMonth(true);
    const row = {
      year: parseInt(editingMonth.year),
      month: parseInt(editingMonth.month),
      artist_name: editingMonth.artist_name,
      intro_text: editingMonth.intro_text || null,
      active: editingMonth.active !== false,
    };
    const { error } = editingMonth.id
      ? await sb.from('art_challenge_months').update(row).eq('id', editingMonth.id)
      : await sb.from('art_challenge_months').insert(row);
    setSavingMonth(false);
    if (error) {
      alert('No se ha podido guardar: ' + error.message);
      return;
    }
    setEditingMonth(null);
    load();
  }
  async function toggleActive(m) {
    if (
      !(await sbUpdateChecked(
        sb
          .from('art_challenge_months')
          .update({
            active: !m.active,
          })
          .eq('id', m.id),
        'cambiar el estado del mes',
      ))
    )
      return;
    load();
  }
  async function uploadFactImage(file) {
    if (!file) return;
    setUploadingImg(true);
    const path = `${Date.now()}-${safeFileName(file.name)}`;
    const { error } = await sb.storage.from('art-challenge-images').upload(path, file);
    setUploadingImg(false);
    if (error) {
      alert('Error al subir: ' + error.message);
      return;
    }
    const { data } = sb.storage.from('art-challenge-images').getPublicUrl(path);
    setNewFact((f) => ({
      ...f,
      image_path: data.publicUrl,
    }));
  }
  async function saveFact(monthId) {
    if (!newFact.text.trim()) {
      alert('Escribe el texto de la curiosidad.');
      return;
    }
    if (savingFact) return;
    setSavingFact(true);
    const { error } = await sb.from('art_challenge_facts').insert({
      month_id: monthId,
      publish_date: newFact.publish_date,
      text: newFact.text.trim(),
      image_path: newFact.image_path,
    });
    setSavingFact(false);
    if (error) {
      alert('No se ha podido guardar: ' + error.message);
      return;
    }
    setAddingFactFor(null);
    setNewFact({
      publish_date: todayISO,
      text: '',
      image_path: null,
    });
    load();
  }
  async function removeFact(id) {
    if (!window.confirm('¿Borrar esta curiosidad?')) return;
    const { error } = await sbDeleteChecked(sb.from('art_challenge_facts').delete().eq('id', id));
    if (error) {
      alert('No se ha podido borrar: ' + error.message);
      return;
    }
    load();
  }
  return (
    <div>
      <button
        className="btn-primary"
        style={{
          marginBottom: 12,
        }}
        onClick={() =>
          setEditingMonth({
            year: CY,
            month: CM,
            artist_name: '',
            intro_text: '',
            active: true,
          })
        }
      >
        + Nuevo mes / artista
      </button>
      {months.map((m) => {
        const mFacts = facts.filter((f) => f.month_id === m.id);
        return (
          <div
            key={m.id}
            className="card"
            style={{
              marginBottom: 12,
              opacity: m.active ? 1 : 0.6,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <b>
                  {MN[m.month]} {m.year} — {m.artist_name}
                </b>{' '}
                {m.active && (
                  <span
                    className="badge badge-ok"
                    style={{
                      marginLeft: 6,
                    }}
                  >
                    Activo
                  </span>
                )}
              </div>
              <span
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
                  onClick={() => setEditingMonth(m)}
                >
                  Editar
                </button>
                <button
                  className="btn-ghost"
                  style={{
                    padding: '4px 10px',
                    fontSize: 12,
                  }}
                  onClick={() => toggleActive(m)}
                >
                  {m.active ? 'Desactivar' : 'Activar'}
                </button>
              </span>
            </div>
            {m.intro_text && (
              <p
                style={{
                  fontSize: 13,
                  color: 'var(--gris)',
                }}
              >
                {m.intro_text}
              </p>
            )}
            <div
              style={{
                marginTop: 8,
                borderTop: '1px solid #EEF2F8',
                paddingTop: 8,
              }}
            >
              {mFacts.length === 0 && (
                <div
                  style={{
                    fontSize: 13,
                    color: 'var(--gris)',
                  }}
                >
                  Sin curiosidades todavía.
                </div>
              )}
              {mFacts.map((f) => (
                <div
                  key={f.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '5px 0',
                    borderBottom: '1px solid #EEF2F8',
                    fontSize: 13,
                  }}
                >
                  <span>
                    {f.publish_date} — {f.text.slice(0, 60)}
                    {f.text.length > 60 ? '…' : ''} {f.image_path && '🖼️'}{' '}
                    {f.publish_date > todayISO && (
                      <span
                        className="badge"
                        style={{
                          background: '#eee',
                          color: 'var(--gris)',
                          fontSize: 10,
                        }}
                      >
                        programada
                      </span>
                    )}
                  </span>
                  <button
                    className="btn-ghost"
                    style={{
                      padding: '2px 8px',
                      fontSize: 11,
                      color: 'var(--rojo)',
                    }}
                    onClick={() => removeFact(f.id)}
                  >
                    Borrar
                  </button>
                </div>
              ))}
              {addingFactFor === m.id ? (
                <div
                  style={{
                    marginTop: 10,
                    background: 'var(--fondo)',
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <Field label="Fecha en la que se muestra">
                    <input
                      type="date"
                      value={newFact.publish_date}
                      onChange={(e) =>
                        setNewFact({
                          ...newFact,
                          publish_date: e.target.value,
                        })
                      }
                    />
                  </Field>
                  <Field label="Texto de la curiosidad">
                    <textarea
                      rows={3}
                      style={{
                        width: '100%',
                      }}
                      value={newFact.text}
                      onChange={(e) =>
                        setNewFact({
                          ...newFact,
                          text: e.target.value,
                        })
                      }
                    />
                  </Field>
                  <Field label="Imagen (opcional)">
                    {newFact.image_path && (
                      <img
                        src={newFact.image_path}
                        alt=""
                        style={{
                          width: '100%',
                          maxHeight: 140,
                          objectFit: 'cover',
                          borderRadius: 8,
                          marginBottom: 6,
                        }}
                      />
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => uploadFactImage(e.target.files[0])}
                    />
                    {uploadingImg && (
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
                  <div className="row">
                    <button className="btn-ghost" onClick={() => setAddingFactFor(null)}>
                      Cancelar
                    </button>
                    <button
                      className="btn-primary"
                      disabled={savingFact}
                      onClick={() => saveFact(m.id)}
                    >
                      {savingFact ? 'Guardando…' : 'Guardar curiosidad'}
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
                  onClick={() => {
                    setAddingFactFor(m.id);
                    setNewFact({
                      publish_date: todayISO,
                      text: '',
                      image_path: null,
                    });
                  }}
                >
                  + Añadir curiosidad
                </button>
              )}
            </div>
          </div>
        );
      })}
      {editingMonth && (
        <div className="modal-bg" onClick={() => setEditingMonth(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3
              style={{
                marginTop: 0,
              }}
            >
              {editingMonth.id ? 'Editar' : 'Nuevo'} mes del reto
            </h3>
            <div className="row">
              <div className="col">
                <Field label="Mes">
                  <select
                    value={editingMonth.month}
                    onChange={(e) =>
                      setEditingMonth({
                        ...editingMonth,
                        month: e.target.value,
                      })
                    }
                  >
                    {MN.slice(1).map((m, i) => (
                      <option key={i + 1} value={i + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="col">
                <Field label="Año">
                  <input
                    type="number"
                    value={editingMonth.year}
                    onChange={(e) =>
                      setEditingMonth({
                        ...editingMonth,
                        year: e.target.value,
                      })
                    }
                  />
                </Field>
              </div>
            </div>
            <Field label="Artista">
              <input
                value={editingMonth.artist_name}
                onChange={(e) =>
                  setEditingMonth({
                    ...editingMonth,
                    artist_name: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Introducción (opcional)">
              <textarea
                rows={3}
                style={{
                  width: '100%',
                }}
                value={editingMonth.intro_text || ''}
                onChange={(e) =>
                  setEditingMonth({
                    ...editingMonth,
                    intro_text: e.target.value,
                  })
                }
              />
            </Field>
            <label
              className="row"
              style={{
                gap: 6,
                alignItems: 'center',
              }}
            >
              <input
                type="checkbox"
                checked={editingMonth.active !== false}
                onChange={(e) =>
                  setEditingMonth({
                    ...editingMonth,
                    active: e.target.checked,
                  })
                }
              />{' '}
              Activo (visible para todos ahora mismo)
            </label>
            <div
              className="row"
              style={{
                marginTop: 10,
              }}
            >
              <button className="btn-ghost" onClick={() => setEditingMonth(null)}>
                Cancelar
              </button>
              <button className="btn-primary" disabled={savingMonth} onClick={saveMonth}>
                {savingMonth ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
