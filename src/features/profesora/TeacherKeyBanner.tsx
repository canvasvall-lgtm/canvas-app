import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';

export function TeacherKeyBanner({ teacherName }) {
  const storeKey = 'canvas_key_seen_' + (teacherName || '');
  const [changedAt, setChangedAt] = useState(null);
  useEffect(() => {
    sb.from('key_cabinet_code')
      .select('updated_at')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!data || !data.updated_at) return;
        let seen = null;
        try {
          seen = localStorage.getItem(storeKey);
        } catch (e) {}
        if (!seen) {
          try {
            localStorage.setItem(storeKey, data.updated_at);
          } catch (e) {}
          return;
        }
        if (data.updated_at > seen) setChangedAt(data.updated_at);
      });
  }, []);
  if (!changedAt) return null;
  return (
    <div
      className="card"
      style={{ marginBottom: 14, borderLeft: '4px solid var(--mostaza)', background: '#FFF3D6' }}
    >
      <div style={{ fontWeight: 800, color: 'var(--azul-oscuro)' }}>
        🔑 Han cambiado el código del cajetín de llaves
      </div>
      <div style={{ fontSize: 13, marginTop: 4 }}>
        {'Dirección lo ha actualizado el ' +
          new Date(changedAt).toLocaleDateString('es-ES') +
          '. Míralo en la pestaña «Llaves».'}
      </div>
      <button
        className="btn-ghost"
        style={{ marginTop: 8, fontSize: 12, padding: '4px 10px' }}
        onClick={() => {
          try {
            localStorage.setItem(storeKey, changedAt);
          } catch (e) {}
          setChangedAt(null);
        }}
      >
        ✓ Entendido
      </button>
    </div>
  );
}
