import { useState } from 'react';
import { computeAttendanceStats } from '../../../domain/attendance';

export function AttendanceKPI({ groups, overrides, cancelledSessions, attendance }) {
  const [days, setDays] = useState(30);
  const [openT, setOpenT] = useState(null);
  const by = computeAttendanceStats(groups, overrides, cancelledSessions, attendance, days);
  const names = Object.keys(by).sort((a, b) => by[a].done / by[a].total - by[b].done / by[b].total);
  const tot = names.reduce((t, n) => ({ d: t.d + by[n].done, t: t.t + by[n].total }), {
    d: 0,
    t: 0,
  });
  const col = (p) => (p >= 90 ? 'var(--verde)' : p >= 70 ? 'var(--mostaza)' : 'var(--rojo)');
  return (
    <div className="card">
      <div className="row" style={{ gap: 6, marginBottom: 10 }}>
        {[
          [30, '30 días'],
          [60, '60 días'],
          [120, '120 días'],
          [400, 'Todo el curso'],
        ].map(([d, l]: any) => (
          <button
            key={d}
            className={days === d ? 'btn-primary' : 'btn-ghost'}
            style={{ fontSize: 12, padding: '4px 10px' }}
            onClick={() => setDays(d)}
          >
            {l}
          </button>
        ))}
      </div>
      {names.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--gris)' }}>
          Todavía no hay clases pasadas en este periodo.
        </p>
      ) : (
        <div>
          <div style={{ fontSize: 13, marginBottom: 8 }}>
            Total: <b>{tot.t ? Math.round((100 * tot.d) / tot.t) : 0}%</b>
            {' (' + tot.d + ' de ' + tot.t + ' clases con lista)'}
          </div>
          {names.map((n) => {
            const x = by[n],
              p = Math.round((100 * x.done) / x.total);
            return (
              <div key={n} style={{ marginBottom: 8 }}>
                <div
                  onClick={() => x.missing.length && setOpenT(openT === n ? null : n)}
                  style={{ cursor: x.missing.length ? 'pointer' : 'default' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                    <b>{n}</b>
                    <span style={{ color: col(p), fontWeight: 800 }}>
                      {p +
                        '% · ' +
                        x.done +
                        '/' +
                        x.total +
                        (x.missing.length ? (openT === n ? ' ▲' : ' ▼') : '')}
                    </span>
                  </div>
                  <div style={{ background: '#EEF2F8', borderRadius: 6, height: 8, marginTop: 3 }}>
                    <div
                      style={{ width: p + '%', height: 8, borderRadius: 6, background: col(p) }}
                    />
                  </div>
                </div>
                {openT === n && (
                  <div style={{ fontSize: 12, marginTop: 4, paddingLeft: 8 }}>
                    {x.missing
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .map((m, i) => (
                        <div key={i}>
                          {'• ' +
                            m.group.name +
                            ' — ' +
                            new Date(m.date + 'T12:00:00').toLocaleDateString('es-ES', {
                              weekday: 'short',
                              day: '2-digit',
                              month: '2-digit',
                            })}
                        </div>
                      ))}
                  </div>
                )}
              </div>
            );
          })}
          <p style={{ fontSize: 11, color: 'var(--gris)', marginTop: 8 }}>
            Cuenta las clases ya pasadas (sin contar hoy ni las canceladas). Si hubo sustitución,
            cuenta para quien sustituyó.
          </p>
        </div>
      )}
    </div>
  );
}
