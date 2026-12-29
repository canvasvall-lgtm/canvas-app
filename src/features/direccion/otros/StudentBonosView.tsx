import { useEffect, useState } from 'react';
import { sbDeleteChecked } from '../../../core/data/queries';
import { openReceipt } from '../../../core/data/receipts';
import { sb } from '../../../core/supabase';

export function StudentBonosView() {
  const [passes, setPasses] = useState([]);
  const [profiles, setProfiles] = useState([]);
  function load() {
    sb.from('flex_passes')
      .select('*')
      .order('created_at', {
        ascending: false,
      })
      .then(({ data }) => setPasses(data || []));
    sb.from('profiles')
      .select('id,display_name')
      .then(({ data }) => setProfiles(data || []));
  }
  useEffect(load, []);
  const [busyPass, setBusyPass] = useState(null);
  async function validate(p) {
    if (busyPass) return;
    setBusyPass(p.id);
    const { data, error } = await sb
      .from('flex_passes')
      .update({
        status: 'validated',
      })
      .eq('id', p.id)
      .select();
    setBusyPass(null);
    if (error) {
      alert('No se ha podido validar el bono: ' + error.message);
      return;
    }
    if (!data || data.length === 0) {
      alert(
        'No se ha podido validar el bono: la base de datos no ha permitido el cambio. Recarga la app e inténtalo de nuevo.',
      );
      return;
    }
    load();
  }
  async function removePass(p) {
    const s = profiles.find((pp) => pp.id === p.student_id);
    if (
      !window.confirm(
        `¿Eliminar este ${p.pass_type === 'bono5' ? 'Bono 5' : 'Bono 10'} de ${s?.display_name || 'esta alumna'}? Solo hazlo si está duplicado o fue un error: se borra del todo.`,
      )
    )
      return;
    if (busyPass) return;
    setBusyPass(p.id);
    const { error } = await sbDeleteChecked(sb.from('flex_passes').delete().eq('id', p.id));
    setBusyPass(null);
    if (error) {
      alert('No se ha podido eliminar el bono: ' + error.message);
      return;
    }
    load();
  }
  async function viewProof(path) {
    await openReceipt(['receipts'], path);
  }
  const pending = passes.filter((p) => p.status !== 'validated');
  return (
    <div>
      {pending.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: 14,
            borderLeft: '4px solid var(--mostaza)',
            background: '#FFF3D6',
          }}
        >
          🔔{' '}
          <b>
            {pending.length} bono{pending.length !== 1 ? 's' : ''} comprado
            {pending.length !== 1 ? 's' : ''} pendiente{pending.length !== 1 ? 's' : ''} de validar
          </b>
        </div>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Alumna</th>
              <th>Tipo</th>
              <th>Usadas</th>
              <th>Caduca</th>
              <th>Pago</th>
              <th>Estado</th>
              <th>Justif.</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {passes.map((p) => {
              const s = profiles.find((pp) => pp.id === p.student_id);
              return (
                <tr key={p.id}>
                  <td>{s?.display_name || '—'}</td>
                  <td>{p.pass_type === 'bono5' ? 'Bono 5' : 'Bono 10'}</td>
                  <td>
                    {p.sessions_used}/{p.total_sessions}
                  </td>
                  <td>{p.valid_until}</td>
                  <td>
                    {p.payment_method === 'efectivo'
                      ? 'Efectivo'
                      : p.payment_method === 'transferencia'
                        ? 'Transferencia'
                        : '—'}
                  </td>
                  <td>
                    {p.status === 'validated' ? (
                      <span className="badge badge-ok">Validado</span>
                    ) : p.status === 'uploaded' ? (
                      <span className="badge badge-warn">Justif. subido</span>
                    ) : (
                      <span className="badge badge-bad">Pendiente</span>
                    )}
                  </td>
                  <td>
                    {p.file_path && (
                      <a
                        href="#"
                        onClick={(e) => {
                          e.preventDefault();
                          viewProof(p.file_path);
                        }}
                      >
                        Ver
                      </a>
                    )}
                  </td>
                  <td>
                    {p.status !== 'validated' && (
                      <button
                        className="btn-secondary"
                        style={{
                          padding: '3px 8px',
                          fontSize: 11,
                        }}
                        disabled={!!busyPass}
                        onClick={() => validate(p)}
                      >
                        {busyPass === p.id ? '…' : 'Validar'}
                      </button>
                    )}
                    {(p.sessions_used || 0) === 0 && (
                      <button
                        className="btn-ghost"
                        style={{
                          padding: '3px 8px',
                          fontSize: 11,
                          color: 'var(--rojo)',
                          marginLeft: 4,
                        }}
                        disabled={!!busyPass}
                        onClick={() => removePass(p)}
                      >
                        Eliminar
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {passes.length === 0 && (
        <div className="empty">Todavía no hay ningún bono de clases asignado ni comprado.</div>
      )}
    </div>
  );
}
