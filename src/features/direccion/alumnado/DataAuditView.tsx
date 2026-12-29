import { CM, CY, DNF, MN } from '../../../domain/dates';
import { withdrawalIsCurrent } from '../../../domain/fees';
import { COURSE_START_YEAR } from '../../../domain/settings';
import { TEACHERS } from '../../../domain/teachers';

export function DataAuditView({
  groups,
  profiles,
  extraEnrollments,
  familyMembers,
  payments,
  withdrawals,
}) {
  const students = profiles.filter((p) => p.role === 'student');
  const incomplete = students.filter((s) => !s.group_id && s.enrollment_mode !== 'flex');
  const duplicatedExtra = extraEnrollments
    .filter((e) => {
      const p = students.find((s) => s.id === e.student_id);
      return p && p.group_id === e.group_id;
    })
    .map((e) => ({
      ...e,
      studentName: students.find((s) => s.id === e.student_id)?.display_name,
    }));
  const extraCounts = {};
  extraEnrollments.forEach((e) => {
    extraCounts[e.student_id] = (extraCounts[e.student_id] || 0) + 1;
  });
  const ambiguousOrphans = students.filter((s) => !s.group_id && (extraCounts[s.id] || 0) >= 2);
  const groupIds = new Set(groups.map((g) => g.id));
  const brokenGroupRef = students.filter((s) => s.group_id && !groupIds.has(s.group_id));
  const zeroPayments = payments.filter(
    (p) => p.status === 'validated' && (!p.amount || p.amount <= 0),
  );
  const missingPhone = students.filter(
    (s) => !s.guardian_phone && (s.group_id || s.enrollment_mode === 'flex'),
  );
  const typoTeachers = groups.filter((g) => g.active !== false && !TEACHERS.includes(g.teacher));
  const wrongStart = students.filter((s) => {
    if (!s.group_id || s.enrollment_mode === 'flex') return false;
    const g = groups.find((gg) => gg.id === s.group_id);
    if (!g || !g.start_date) return false;
    if (!s.enrollment_start_year || !s.enrollment_start_month) return true;
    const enrolledKey = s.enrollment_start_year * 12 + s.enrollment_start_month;
    const groupStartKey =
      parseInt(g.start_date.slice(0, 4)) * 12 + parseInt(g.start_date.slice(5, 7));
    return enrolledKey < groupStartKey;
  });
  const missingEnrollmentFee = students.filter((s) => {
    if (!s.group_id && s.enrollment_mode !== 'flex') return false;
    if (s.enrollment_fee != null) return false;
    if (!s.created_at) return false;
    return s.created_at.slice(0, 10) >= `${COURSE_START_YEAR}-07-01`;
  });
  const courseYearStart = `${COURSE_START_YEAR}-07-01`;
  const feeZeroOutsideAugust = students.filter((s) => {
    if (!s.group_id && s.enrollment_mode !== 'flex') return false;
    if (s.enrollment_fee !== 0 || !s.created_at) return false;
    const cd = s.created_at.slice(0, 10);
    return cd >= `${COURSE_START_YEAR}-09-01`; // solo agosto es gratis
  });
  const feePaidNotRecorded = students.filter((s) => {
    if (!(s.enrollment_fee > 0) || !s.enrollment_fee_paid) return false;
    if (!s.created_at || s.created_at.slice(0, 10) < courseYearStart) return false;
    return !payments.some((p) => p.student_id === s.id && (p.enrollment_fee_included || 0) > 0);
  });
  const nowKey = CY * 12 + CM;
  const withdrawnStillEnrolled = students.filter((s) => {
    if (!s.group_id && s.enrollment_mode !== 'flex') return false;
    return (withdrawals || []).some(
      (w) =>
        w.student_id === s.id &&
        withdrawalIsCurrent(w, s) &&
        w.effective_year * 12 + w.effective_month <= nowKey,
    );
  });
  const sections = [
    {
      title: '💶 Matrícula a 0€ fuera de agosto',
      items: feeZeroOutsideAugust,
      render: (s) =>
        `${s.display_name} — alta del ${(s.created_at || '').slice(0, 10)} con matrícula de 0€. Solo agosto es gratis: comprueba si debía pagarla.`,
    },
    {
      title: '🧾 Matrícula pagada que no consta en ningún pago',
      items: feePaidNotRecorded,
      render: (s) =>
        `${s.display_name} — matrícula de ${s.enrollment_fee}€ marcada como pagada, pero ningún pago la incluye, así que no suma en ingresos. Ajusta el pago del mes en que la abonó.`,
    },
    {
      title: '🚪 Bajas ya efectivas que siguen inscritas',
      items: withdrawnStillEnrolled,
      render: (s) =>
        `${s.display_name} — pidió la baja y ya ha llegado su fecha, pero sigue con clase asignada. Quítala de sus clases para que deje de contar como activa.`,
    },
    {
      title: '🧾 Matrícula sin registrar (alumnas nuevas de este curso)',
      items: missingEnrollmentFee,
      render: (s) =>
        `${s.display_name} — dada de alta el ${(s.created_at || '').slice(0, 10)} sin ninguna matrícula asignada (ni siquiera 0€). Revisa si debía pagarla y corrígelo en su ficha o con SQL.`,
    },
    {
      title: '📋 Inscripciones sin completar',
      items: incomplete,
      render: (s) => `${s.display_name} — sin clase ni modalidad flexible`,
    },
    {
      title: '📅 Primer mes de pago mal calculado',
      items: wrongStart,
      render: (s) => {
        const g = groups.find((gg) => gg.id === s.group_id);
        return `${s.display_name} — su clase (${g?.name}) empieza el ${g?.start_date}, pero su primer mes registrado es ${s.enrollment_start_month ? `${MN[s.enrollment_start_month]} ${s.enrollment_start_year}` : 'ninguno (vacío)'}`;
      },
    },
    {
      title: '🔁 Clase extra duplicando la principal',
      items: duplicatedExtra,
      render: (e) =>
        `${e.studentName} — clase extra apuntando al mismo grupo que ya tiene como principal`,
    },
    {
      title: '❓ Sin clase principal, con varias extra',
      items: ambiguousOrphans,
      render: (s) =>
        `${s.display_name} — sin clase principal pero con ${extraCounts[s.id]} filas extra (revisar a mano cuál debería ser la principal)`,
    },
    {
      title: '🔗 Clase principal que ya no existe',
      items: brokenGroupRef,
      render: (s) => `${s.display_name} — su clase asignada fue borrada o cancelada`,
    },
    {
      title: '💶 Pagos validados en 0€',
      items: zeroPayments,
      render: (p) => {
        const s = students.find((st) => st.id === p.student_id);
        return `${s?.display_name || 'Alumno/a'} — ${MN[p.month]} ${p.year}, validado con ${p.amount || 0}€`;
      },
    },
    {
      title: '📵 Sin teléfono de contacto',
      items: missingPhone,
      render: (s) => `${s.display_name} — no hay ningún teléfono guardado`,
    },
    {
      title: '✏️ Profesora no reconocida en una clase',
      items: typoTeachers,
      render: (g) =>
        `${g.name} (${DNF[g.day - 1]} ${g.time_start}) — profesora "${g.teacher}" no está en la lista oficial`,
    },
  ];
  const totalIssues = sections.reduce((s, sec) => s + sec.items.length, 0);
  return (
    <div>
      <div
        className="card"
        style={{
          marginBottom: 14,
          borderLeft: `4px solid ${totalIssues === 0 ? 'var(--verde)' : 'var(--rojo)'}`,
        }}
      >
        <h3
          style={{
            marginTop: 0,
          }}
        >
          🔍 Auditoría de datos
        </h3>
        <p
          style={{
            fontSize: 13,
            color: 'var(--gris)',
            marginTop: -6,
          }}
        >
          Revisa sola, cada vez que entras aquí, los patrones de fallos que ya hemos visto repetirse
          (como los casos de Martín, Alba o Cristina) — para adelantarte antes de que una familia se
          queje.
        </p>
        {totalIssues === 0 && (
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: 'var(--verde)',
            }}
          >
            ✓ Todo limpio ahora mismo — no se ha detectado ningún caso sospechoso.
          </div>
        )}
      </div>
      {sections
        .filter((sec) => sec.items.length > 0)
        .map((sec, i) => (
          <div
            key={i}
            className="card"
            style={{
              marginBottom: 12,
              borderLeft: '4px solid var(--mostaza)',
            }}
          >
            <h4
              style={{
                marginTop: 0,
              }}
            >
              {sec.title} ({sec.items.length})
            </h4>
            {sec.items.map((item, j) => (
              <div
                key={j}
                style={{
                  fontSize: 13,
                  padding: '5px 0',
                  borderBottom: j < sec.items.length - 1 ? '1px solid #EEF2F8' : 'none',
                }}
              >
                {sec.render(item)}
              </div>
            ))}
          </div>
        ))}
    </div>
  );
}
