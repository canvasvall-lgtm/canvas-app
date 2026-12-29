import { useState } from 'react';
import { CEOHelp } from './CEOHelp';
import { StudentHelp } from './StudentHelp';
import { TeacherHelp } from './TeacherHelp';

export function HelpGuide({ role }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div
      className="card"
      style={{
        marginBottom: 14,
        borderLeft: '4px solid var(--verde)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
        }}
        onClick={() => setExpanded((e) => !e)}
      >
        <h3
          style={{
            margin: 0,
          }}
        >
          ❓ ¿Cómo funciona la app?
        </h3>
        <button
          className="btn-ghost"
          style={{
            padding: '4px 10px',
            fontSize: 12,
          }}
        >
          {expanded ? 'Ocultar' : 'Ver guía'}
        </button>
      </div>
      {expanded && (
        <div
          style={{
            marginTop: 12,
          }}
        >
          {role === 'student' && <StudentHelp />}
          {role === 'teacher' && <TeacherHelp />}
          {role === 'ceo' && <CEOHelp />}
        </div>
      )}
    </div>
  );
}
