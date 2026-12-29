import { useState } from 'react';

export function HelpSection({ title, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      style={{
        borderBottom: '1px solid #EEF2F8',
        padding: '10px 0',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
        }}
        onClick={() => setOpen((o) => !o)}
      >
        <b
          style={{
            fontSize: 14,
            color: 'var(--azul-oscuro)',
          }}
        >
          {title}
        </b>
        <span
          style={{
            fontSize: 13,
            color: 'var(--gris)',
          }}
        >
          {open ? '▲' : '▼'}
        </span>
      </div>
      {open && (
        <div
          style={{
            fontSize: 13,
            marginTop: 8,
            lineHeight: 1.6,
            color: '#333',
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
