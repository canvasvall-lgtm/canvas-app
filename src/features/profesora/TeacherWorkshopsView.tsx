import { useEffect, useState } from 'react';
import { sb } from '../../core/supabase';

export function TeacherWorkshopsView({ teacherName }) {
  const [workshops, setWorkshops] = useState(null);
  const [regs, setRegs] = useState([]);
  const [viewingRegs, setViewingRegs] = useState(null);
  useEffect(() => {
    sb.from('workshops')
      .select('*')
      .eq('teacher', teacherName)
      .order('start_date', {
        ascending: false,
      })
      .then(({ data }) => setWorkshops(data || []));
  }, [teacherName]);
  useEffect(() => {
    if (!workshops || workshops.length === 0) {
      setRegs([]);
      return;
    }
    sb.from('workshop_registrations')
      .select('*')
      .in(
        'workshop_id',
        workshops.map((w) => w.id),
      )
      .then(({ data }) => setRegs(data || []));
  }, [workshops]);
  if (workshops === null) return <div className="loader" />;
  if (workshops.length === 0)
    return <div className="empty">No tienes ningún taller asignado todavía.</div>;
  return (
    <div>
      {workshops.map((w) => {
        const wRegs = regs.filter((r) => r.workshop_id === w.id);
        const validated = wRegs
          .filter((r) => r.status === 'validated')
          .reduce((s, r) => s + (r.amount || 0), 0);
        const pct = w.revenue_share_pct != null ? w.revenue_share_pct : 0.75;
        const mine = Math.round(validated * pct * 100) / 100;
        return (
          <div
            key={w.id}
            className="card"
            style={{
              marginBottom: 10,
            }}
          >
            <b>{w.name}</b> — {w.start_date} → {w.end_date}
            <div
              style={{
                fontSize: 13,
                color: 'var(--gris)',
                marginTop: 4,
              }}
            >
              {wRegs.length} inscritos {w.max_students ? `/ ${w.max_students}` : ''} · Ingresos
              validados: {validated}€ · Tu parte ({Math.round(pct * 100)}%): <b>{mine}€</b>
            </div>
            <button
              className="btn-ghost"
              style={{
                marginTop: 6,
                padding: '4px 10px',
                fontSize: 12,
              }}
              onClick={() => setViewingRegs(viewingRegs === w.id ? null : w.id)}
            >
              {viewingRegs === w.id ? 'Cerrar' : 'Ver inscritos'}
            </button>
            {viewingRegs === w.id && (
              <div
                style={{
                  marginTop: 10,
                  borderTop: '1px solid #EEF2F8',
                  paddingTop: 8,
                }}
              >
                {wRegs.length === 0 && (
                  <div
                    style={{
                      fontSize: 13,
                      color: 'var(--gris)',
                    }}
                  >
                    Todavía no hay nadie inscrito.
                  </div>
                )}
                {wRegs.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '5px 0',
                      borderBottom: '1px solid #EEF2F8',
                      fontSize: 13,
                    }}
                  >
                    <span>
                      {r.student_name} · {r.phone || 'sin teléfono'}
                    </span>
                    {r.status === 'validated' ? (
                      <span className="badge badge-ok">Pagado</span>
                    ) : (
                      <span className="badge badge-bad">Pendiente</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
