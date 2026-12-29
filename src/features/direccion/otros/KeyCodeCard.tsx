import { useEffect, useState } from 'react';
import { notifyTeachersKeyChange } from '../../../core/services/email';
import { sb } from '../../../core/supabase';
import { Field } from '../../../shared/Field';

export function KeyCodeCard({ isCEO }) {
  const [row, setRow] = useState(null);
  const [editing, setEditing] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  function load() {
    sb.from('key_cabinet_code')
      .select('*')
      .order('updated_at', {
        ascending: false,
      })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setRow(data || null));
  }
  useEffect(load, []);
  async function save() {
    if (!/^\d{4}$/.test(newCode)) {
      setMsg('Tiene que ser un número de 4 cifras.');
      return;
    }
    setSaving(true);
    setMsg('');
    const { error } = await sb.from('key_cabinet_code').insert({
      code: newCode,
      updated_by: 'dirección',
    });
    setSaving(false);
    if (error) {
      setMsg('❌ ' + error.message);
      return;
    }
    setEditing(false);
    setNewCode('');
    load();
    notifyTeachersKeyChange();
  }
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
        borderLeft: '4px solid var(--azul-oscuro)',
      }}
    >
      <h4
        style={{
          marginTop: 0,
        }}
      >
        🔑 Código del cajetín de llaves
      </h4>
      {!editing ? (
        <div>
          <div
            style={{
              fontSize: 32,
              fontWeight: 800,
              letterSpacing: 4,
              color: 'var(--azul-oscuro)',
            }}
          >
            {row?.code || '----'}
          </div>
          {row?.updated_at && (
            <p
              style={{
                fontSize: 11,
                color: 'var(--gris)',
                marginTop: 4,
              }}
            >
              Actualizado el {new Date(row.updated_at).toLocaleDateString('es-ES')}
            </p>
          )}
          {isCEO && (
            <button
              className="btn-ghost"
              style={{
                marginTop: 6,
              }}
              onClick={() => setEditing(true)}
            >
              Cambiar código
            </button>
          )}
        </div>
      ) : (
        <div>
          <Field label="Nuevo código (4 números)">
            <input
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              maxLength={4}
              placeholder="Ej: 4821"
            />
          </Field>
          {msg && (
            <p
              style={{
                fontSize: 13,
                color: 'var(--rojo)',
              }}
            >
              {msg}
            </p>
          )}
          <div className="row">
            <button
              className="btn-ghost"
              onClick={() => {
                setEditing(false);
                setMsg('');
              }}
            >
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
