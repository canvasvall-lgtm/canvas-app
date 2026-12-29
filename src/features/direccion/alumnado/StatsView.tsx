import { useMemo } from 'react';
import { DNF, ageFromBirthdate } from '../../../domain/dates';
import { capOf, effectiveRoster } from '../../../domain/groups';
import { BarChart } from '../../../shared/BarChart';

export function StatsView({ groups, profiles, attendance, extraEnrollments, familyMembers }) {
  const students = profiles.filter((p) => p.role === 'student');
  const occupancyByClass = useMemo(() => {
    return groups
      .filter((g) => g.active !== false)
      .map((g) => {
        const count = effectiveRoster(g, profiles, extraEnrollments, familyMembers).length;
        const cap = capOf(g);
        return {
          g,
          count,
          cap,
          pct: cap > 0 ? Math.round((count / cap) * 100) : 0,
        };
      })
      .sort((a, b) => a.pct - b.pct);
  }, [groups, profiles, extraEnrollments, familyMembers]);
  const attendanceByStudent = useMemo(() => {
    const roster = [];
    groups.forEach((g) =>
      effectiveRoster(g, profiles, extraEnrollments, familyMembers).forEach((name) =>
        roster.push({
          name,
          groupName: g.name,
        }),
      ),
    );
    return roster
      .map((r) => {
        const rows = attendance.filter((a) => a.student_name === r.name);
        const pr = rows.filter((a) => a.status === 'pr').length;
        const ar = rows.filter((a) => a.status === 'ar').length;
        const ab = rows.filter((a) => a.status === 'ab').length;
        const total = pr + ar + ab;
        return {
          ...r,
          pr,
          ar,
          ab,
          total,
          pct: total > 0 ? Math.round((100 * pr) / total) : null,
        };
      })
      .filter((r) => r.total >= 2)
      .sort((a, b) => (a.pct ?? 100) - (b.pct ?? 100));
  }, [groups, profiles, attendance, extraEnrollments, familyMembers]);
  const lowAttendance = attendanceByStudent.filter((r) => r.pct !== null && r.pct < 70);
  const byWeekday = useMemo(() => {
    return DNF.map((label, i) => {
      const dow = i + 1;
      const count = groups
        .filter((g) => g.day === dow && g.active !== false)
        .reduce(
          (s, g) => s + effectiveRoster(g, profiles, extraEnrollments, familyMembers).length,
          0,
        );
      return {
        label: label.slice(0, 3),
        value: count,
      };
    });
  }, [groups, profiles, extraEnrollments, familyMembers]);
  const ageGroups = useMemo(() => {
    const buckets = {
      'Niños (≤8)': 0,
      'Jóvenes (9-13)': 0,
      'Adultos (14+)': 0,
      'Sin fecha': 0,
    };
    students.forEach((s) => {
      const age = ageFromBirthdate(s.birthdate);
      if (age === null) buckets['Sin fecha']++;
      else if (age <= 8) buckets['Niños (≤8)']++;
      else if (age <= 13) buckets['Jóvenes (9-13)']++;
      else buckets['Adultos (14+)']++;
    });
    return buckets;
  }, [students]);
  const paymentPref = useMemo(() => {
    const efectivo = students.filter((s) => s.preferred_payment_method === 'efectivo').length;
    const transferencia = students.length - efectivo;
    return {
      efectivo,
      transferencia,
    };
  }, [students]);
  const modeBreakdown = useMemo(() => {
    const fija = students.filter((s) => s.group_id && s.enrollment_mode !== 'flex').length;
    const flexible = students.filter((s) => s.enrollment_mode === 'flex').length;
    const sinClase = students.length - fija - flexible;
    return {
      fija,
      flexible,
      sinClase,
    };
  }, [students]);
  const sourceLabels = {
    instagram: 'Instagram',
    facebook: 'Facebook',
    google: 'Google',
    recomendacion: 'Recomendación',
    calle: 'Calle/cartel',
    otro: 'Otro',
  };
  const howFoundUs = useMemo(() => {
    const counts = {};
    students.forEach((s) => {
      if (!s.how_found_us) return;
      counts[s.how_found_us] = (counts[s.how_found_us] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => (b[1] as any) - (a[1] as any))
      .map(([k, v]) => ({ label: sourceLabels[k] || k, value: v }));
  }, [students]);
  const maxAgeBucket = Math.max(1, ...Object.values(ageGroups));
  return (
    <div>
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
          📊 Ocupación por clase
        </h3>
        <p
          style={{
            fontSize: 12,
            color: 'var(--gris)',
            marginTop: -6,
          }}
        >
          De menos a más llena — las de arriba son las que más te interesa vigilar.
        </p>
        {occupancyByClass.map(({ g, count, cap, pct }) => (
          <div
            key={g.id}
            style={{
              marginBottom: 10,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 13,
                marginBottom: 3,
              }}
            >
              <span>
                <b>{g.name}</b> · {DNF[g.day - 1]} {g.time_start} · {g.teacher}
              </span>
              <span
                style={{
                  fontWeight: 700,
                  color: pct <= 30 ? 'var(--rojo)' : pct >= 90 ? 'var(--verde)' : 'var(--gris)',
                }}
              >
                {count}/{cap}
              </span>
            </div>
            <div
              style={{
                background: '#EEF2F8',
                borderRadius: 6,
                height: 8,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, pct)}%`,
                  height: '100%',
                  background:
                    pct <= 30 ? 'var(--rojo)' : pct >= 90 ? 'var(--verde)' : 'var(--mostaza)',
                }}
              />
            </div>
          </div>
        ))}
        {occupancyByClass.length === 0 && (
          <div className="empty">No hay clases activas todavía.</div>
        )}
      </div>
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
          ⚠️ Alumnado con asistencia baja
        </h3>
        <p
          style={{
            fontSize: 12,
            color: 'var(--gris)',
            marginTop: -6,
          }}
        >
          Menos del 70% de asistencia (con al menos 2 sesiones registradas) — puede merecer una
          llamada.
        </p>
        {lowAttendance.length === 0 && (
          <div className="empty">Nadie por debajo del 70% ahora mismo. 🎉</div>
        )}
        {lowAttendance.map((r, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '6px 0',
              borderBottom: '1px solid #EEF2F8',
              fontSize: 13,
            }}
          >
            <span>
              {r.name}{' '}
              <span
                style={{
                  color: 'var(--gris)',
                }}
              >
                · {r.groupName}
              </span>
            </span>
            <span
              style={{
                fontWeight: 700,
                color: 'var(--rojo)',
              }}
            >
              {r.pct}% ({r.pr}/{r.total})
            </span>
          </div>
        ))}
      </div>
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
          📅 Alumnado por día de la semana
        </h3>
        <p
          style={{
            fontSize: 12,
            color: 'var(--gris)',
            marginTop: -6,
          }}
        >
          Suma de alumnos en todas las clases de cada día.
        </p>
        <BarChart data={byWeekday} color="var(--azul-claro)" />
      </div>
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
          🎂 Reparto de edades
        </h3>
        {Object.entries(ageGroups)
          .filter(([k, v]) => v > 0)
          .map(([label, value]) => (
            <div
              key={label}
              style={{
                marginBottom: 8,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 13,
                  marginBottom: 3,
                }}
              >
                <span>{label}</span>
                <span
                  style={{
                    fontWeight: 700,
                  }}
                >
                  {value}
                </span>
              </div>
              <div
                style={{
                  background: '#EEF2F8',
                  borderRadius: 6,
                  height: 8,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${(value / maxAgeBucket) * 100}%`,
                    height: '100%',
                    background: 'var(--mostaza)',
                  }}
                />
              </div>
            </div>
          ))}
      </div>
      <div
        className="row"
        style={{
          gap: 14,
        }}
      >
        <div className="col card">
          <h4
            style={{
              marginTop: 0,
              fontSize: 14,
            }}
          >
            💳 Forma de pago
          </h4>
          <div
            style={{
              fontSize: 13,
              marginBottom: 4,
            }}
          >
            Transferencia: <b>{paymentPref.transferencia}</b>
          </div>
          <div
            style={{
              fontSize: 13,
            }}
          >
            Efectivo: <b>{paymentPref.efectivo}</b>
          </div>
        </div>
        <div className="col card">
          <h4
            style={{
              marginTop: 0,
              fontSize: 14,
            }}
          >
            📋 Modalidad
          </h4>
          <div
            style={{
              fontSize: 13,
              marginBottom: 4,
            }}
          >
            Fija: <b>{modeBreakdown.fija}</b>
          </div>
          <div
            style={{
              fontSize: 13,
              marginBottom: 4,
            }}
          >
            Flexible: <b>{modeBreakdown.flexible}</b>
          </div>
          {modeBreakdown.sinClase > 0 && (
            <div
              style={{
                fontSize: 13,
                color: 'var(--rojo)',
              }}
            >
              Sin clase: <b>{modeBreakdown.sinClase}</b>
            </div>
          )}
        </div>
        {howFoundUs.length > 0 && (
          <div className="card" style={{ marginTop: 14 }}>
            <h4 style={{ marginTop: 0 }}>📣 ¿Cómo nos han conocido?</h4>
            <BarChart data={howFoundUs} color="var(--verde)" />
          </div>
        )}
      </div>
    </div>
  );
}
