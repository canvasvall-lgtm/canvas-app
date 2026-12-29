import { useState } from 'react';

export function DashSections({ sections }) {
  const KEY = 'canvas_dash_open';
  const [open, setOpen] = useState(() => {
    try {
      const v = sessionStorage.getItem(KEY);
      if (v) return JSON.parse(v);
    } catch (e) {}
    const o = {};
    sections.forEach((s) => {
      if (s.key === 'novedades' || s.openByDefault) o[s.key] = true;
    });
    return o;
  });
  function toggle(k) {
    const n = { ...open, [k]: !open[k] };
    setOpen(n);
    try {
      sessionStorage.setItem(KEY, JSON.stringify(n));
    } catch (e) {}
  }
  return (
    <div>
      {sections.map((s) => {
        const isOpen = !!open[s.key];
        return (
          <div
            key={s.key}
            className="card"
            style={{
              marginBottom: 10,
              padding: 0,
              overflow: 'hidden',
              borderLeft: s.badge > 0 ? '4px solid var(--rojo)' : undefined,
            }}
          >
            <div
              onClick={() => toggle(s.key)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '14px 14px',
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <span style={{ fontSize: 22 }}>{s.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, color: 'var(--azul-oscuro)' }}>{s.title}</div>
                {s.summary && (
                  <div style={{ fontSize: 12, color: 'var(--gris)', marginTop: 2 }}>
                    {s.summary}
                  </div>
                )}
              </div>
              {s.badge > 0 && (
                <span
                  style={{
                    background: 'var(--rojo)',
                    color: '#fff',
                    borderRadius: 12,
                    minWidth: 22,
                    height: 22,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 700,
                    padding: '0 6px',
                  }}
                >
                  {s.badge}
                </span>
              )}
              <span style={{ color: 'var(--gris)', fontSize: 14 }}>{isOpen ? '▲' : '▼'}</span>
            </div>
            {isOpen && <div style={{ padding: '0 12px 12px' }}>{s.content}</div>}
          </div>
        );
      })}
    </div>
  );
}
