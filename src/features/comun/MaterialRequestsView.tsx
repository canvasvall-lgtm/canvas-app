import { useEffect, useState } from 'react';
import { sbDeleteChecked } from '../../core/data/queries';
import { sb } from '../../core/supabase';
import { URGENCY_LABELS, URGENCY_ORDER } from '../../domain/materials';
import { Field } from '../../shared/Field';

export function MaterialRequestsView({ viewerName, isCEO }: any) {
  const [requests, setRequests] = useState([]);
  const [adding, setAdding] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [newUrgency, setNewUrgency] = useState('media');
  const [showBought, setShowBought] = useState(false);
  function load() {
    sb.from('material_requests')
      .select('*')
      .order('created_at', {
        ascending: false,
      })
      .then(({ data }) => setRequests(data || []));
  }
  useEffect(load, []);
  async function addRequest() {
    if (!newItem.trim()) {
      alert('Escribe qué hay que comprar.');
      return;
    }
    const { error } = await sb.from('material_requests').insert({
      item_name: newItem.trim(),
      urgency: newUrgency,
      requested_by: viewerName || '—',
    });
    if (error) {
      alert('No se ha podido añadir: ' + error.message);
      return;
    }
    setNewItem('');
    setNewUrgency('media');
    setAdding(false);
    load();
  }
  async function toggleBought(r) {
    const { error } = await sb
      .from('material_requests')
      .update({
        bought: !r.bought,
      })
      .eq('id', r.id);
    if (error) {
      alert('No se ha podido actualizar: ' + error.message);
      return;
    }
    load();
  }
  async function removeRequest(id) {
    if (!window.confirm('¿Borrar este pedido de la lista?')) return;
    const { error } = await sbDeleteChecked(sb.from('material_requests').delete().eq('id', id));
    if (error) {
      alert('No se ha podido borrar: ' + error.message);
      return;
    }
    load();
  }
  const pending = requests
    .filter((r) => !r.bought)
    .sort(
      (a, b) =>
        URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency] ||
        (new Date(b.created_at) as any) - (new Date(a.created_at) as any),
    );
  const bought = requests.filter((r) => r.bought);
  function row(r) {
    return (
      <div
        key={r.id}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '8px 0',
          borderBottom: '1px solid #EEF2F8',
          opacity: r.bought ? 0.55 : 1,
        }}
      >
        <div>
          <div
            style={{
              fontWeight: 700,
              fontSize: 14,
              textDecoration: r.bought ? 'line-through' : 'none',
            }}
          >
            {r.item_name}
          </div>
          <div
            style={{
              fontSize: 12,
              color: 'var(--gris)',
            }}
          >
            {URGENCY_LABELS[r.urgency]} · pedido por {r.requested_by}
          </div>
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
            onClick={() => toggleBought(r)}
          >
            {r.bought ? '↩️ Reabrir' : '✅ Comprado'}
          </button>
          {isCEO && (
            <button
              className="btn-ghost"
              style={{
                padding: '4px 10px',
                fontSize: 12,
                color: 'var(--rojo)',
              }}
              onClick={() => removeRequest(r.id)}
            >
              Borrar
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
        borderLeft: '4px solid var(--mostaza)',
      }}
    >
      <h3
        style={{
          marginTop: 0,
        }}
      >
        🧺 Pedidos de material
      </h3>
      <p
        style={{
          fontSize: 13,
          color: 'var(--gris)',
          marginTop: -6,
        }}
      >
        Aquí apuntáis, entre todas, lo que hace falta comprar para la academia — cualquiera puede
        añadir un pedido y marcar la urgencia.
      </p>
      {pending.length === 0 && (
        <div className="empty">No hay nada pendiente de comprar ahora mismo.</div>
      )}
      {pending.map(row)}
      {adding ? (
        <div
          style={{
            marginTop: 10,
            background: 'var(--fondo)',
            borderRadius: 10,
            padding: 12,
          }}
        >
          <Field label="¿Qué hay que comprar?">
            <input
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              placeholder="Ej: témperas rojas, folios A3…"
            />
          </Field>
          <Field label="Urgencia">
            <select value={newUrgency} onChange={(e) => setNewUrgency(e.target.value)}>
              <option value="alta">🔴 Muy urgente</option>
              <option value="media">🟡 Medianamente urgente</option>
              <option value="baja">🟢 Poco urgente</option>
            </select>
          </Field>
          <div className="row">
            <button className="btn-ghost" onClick={() => setAdding(false)}>
              Cancelar
            </button>
            <button className="btn-primary" onClick={addRequest}>
              Añadir pedido
            </button>
          </div>
        </div>
      ) : (
        <button
          className="btn-primary"
          style={{
            marginTop: 10,
          }}
          onClick={() => setAdding(true)}
        >
          + Añadir pedido
        </button>
      )}
      {bought.length > 0 && (
        <div
          style={{
            marginTop: 14,
          }}
        >
          <button className="btn-ghost" onClick={() => setShowBought((s) => !s)}>
            {showBought ? 'Ocultar' : 'Ver'} ya comprados ({bought.length})
          </button>
          {showBought && (
            <div
              style={{
                marginTop: 8,
              }}
            >
              {bought.map(row)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
