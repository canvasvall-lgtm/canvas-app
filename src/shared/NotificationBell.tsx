import { useState } from 'react';
import { sb } from '../core/supabase';

export function NotificationBell({ profile, items }) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  function toggle() {
    const willOpen = !open;
    setOpen(willOpen);
    if (willOpen && !checked) {
      setChecked(true);
      sb.from('profiles')
        .update({
          last_dashboard_visit: new Date().toISOString(),
        })
        .eq('id', profile.id);
    }
  }
  const count = items.length;
  return (
    <div
      style={{
        position: 'relative',
      }}
    >
      <button
        onClick={toggle}
        style={{
          background: 'none',
          border: 'none',
          fontSize: 22,
          cursor: 'pointer',
          position: 'relative',
          padding: 4,
          color: '#fff',
        }}
      >
        🔔
        {count > 0 && (
          <span
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              background: 'var(--rojo)',
              color: '#fff',
              borderRadius: '50%',
              minWidth: 16,
              height: 16,
              fontSize: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              padding: '0 3px',
            }}
          >
            {count}
          </span>
        )}
      </button>
      {open && (
        <div
          style={{
            position: 'absolute',
            top: '120%',
            right: 0,
            background: '#fff',
            borderRadius: 12,
            boxShadow: '0 6px 24px rgba(0,0,0,0.2)',
            width: 290,
            maxHeight: 380,
            overflowY: 'auto',
            zIndex: 200,
          }}
        >
          <div
            style={{
              padding: '10px 12px',
              fontWeight: 800,
              color: 'var(--azul-oscuro)',
              borderBottom: '1px solid #EEF2F8',
              fontSize: 13,
            }}
          >
            Notificaciones
          </div>
          {items.length === 0 && (
            <div
              style={{
                padding: 16,
                fontSize: 13,
                color: 'var(--gris)',
                textAlign: 'center',
              }}
            >
              Sin novedades por ahora ✓
            </div>
          )}
          {items.map((it, i) => (
            <div
              key={i}
              style={{
                padding: '10px 12px',
                fontSize: 13,
                borderBottom: '1px solid #EEF2F8',
                color: it.urgent ? 'var(--rojo)' : '#333',
              }}
            >
              {it.urgent ? '⚠️ ' : '• '}
              {it.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
