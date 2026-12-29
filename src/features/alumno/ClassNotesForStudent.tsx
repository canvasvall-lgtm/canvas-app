import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';

export function ClassNotesForStudent({ groupIds, allGroups }) {
  const [notes, setNotes] = useState([]);
  useEffect(() => {
    if (!groupIds || groupIds.length === 0) {
      setNotes([]);
      return;
    }
    sb.from('class_notes')
      .select('*')
      .in('group_id', groupIds)
      .order('created_at', {
        ascending: false,
      })
      .limit(10)
      .then(({ data }) => setNotes(data || []));
  }, [(groupIds || []).join(',')]);
  if (notes.length === 0) return null;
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
        📣 Avisos de tus profesoras
      </h3>
      {notes.map((n) => {
        const g = (allGroups || []).find((gg) => gg.id === n.group_id);
        return (
          <div
            key={n.id}
            style={{
              marginBottom: 8,
              background: 'var(--fondo)',
              borderRadius: 8,
              padding: 10,
            }}
          >
            <div
              style={{
                fontSize: 13,
              }}
            >
              {n.message}
            </div>
            <div
              style={{
                fontSize: 11,
                color: 'var(--gris)',
                marginTop: 2,
              }}
            >
              {g ? g.name + ' · ' : ''}
              {n.teacher_name} · {new Date(n.created_at).toLocaleString('es-ES')}
            </div>
          </div>
        );
      })}
    </div>
  );
}
