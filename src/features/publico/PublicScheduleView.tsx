import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';
import { WeeklyTimetable } from '../comun/WeeklyTimetable';

export function PublicScheduleView({ onBack, onRegister }) {
  const [groups, setGroups] = useState(null);
  const [loadError, setLoadError] = useState(null);
  useEffect(() => {
    sb.from('groups')
      .select('*')
      .order('day')
      .then(({ data, error }) => {
        if (error) {
          setLoadError(error.message);
          setGroups([]);
          return;
        }
        setGroups(data || []);
      });
  }, []);
  return (
    <div className="card">
      <h2
        style={{
          marginTop: 0,
          color: 'var(--azul-oscuro)',
        }}
      >
        Horario de clases 📅
      </h2>
      <p
        style={{
          fontSize: 13,
          color: 'var(--gris)',
        }}
      >
        Así de lleno o de libre está cada grupo ahora mismo. Cuando encuentres el que te venga bien,
        puedes inscribirte directamente.
      </p>
      {loadError && (
        <div
          style={{
            background: '#FCE7E7',
            border: '2px solid var(--rojo)',
            borderRadius: 10,
            padding: 12,
            fontSize: 13,
            color: 'var(--rojo)',
            marginBottom: 10,
          }}
        >
          ⚠️ No se ha podido cargar el horario: {loadError}
        </div>
      )}
      {groups === null && <div className="loader" />}
      {groups && groups.length === 0 && !loadError && (
        <div className="empty">Todavía no hay clases publicadas.</div>
      )}
      {groups && groups.length > 0 && <WeeklyTimetable groups={groups} profiles={[]} />}
      <div
        className="row"
        style={{
          marginTop: 14,
        }}
      >
        <button
          className="btn-ghost"
          style={{
            flex: 1,
          }}
          onClick={onBack}
        >
          ← Volver
        </button>
        <button
          className="btn-primary"
          style={{
            flex: 1,
          }}
          onClick={onRegister}
        >
          🎨 ¡Inscríbete aquí!
        </button>
      </div>
    </div>
  );
}
