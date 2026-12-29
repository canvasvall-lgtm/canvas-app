import { describe, expect, it } from 'vitest';
import { computeTeacherPay } from './teacher-pay';

const groups = [
  { id: 1, teacher: 'Luz', time_start: '17:00', time_end: '18:30' },
  { id: 2, teacher: 'Inge', time_start: '18:00', time_end: '20:00', pay_model: 'revenue_share' },
];
const list = (group_id: number, session_date: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({
    group_id,
    session_date,
    student_name: `A${i}`,
    status: 'pr',
  }));
const base = {
  groups,
  rates: [
    { teacher_name: 'Luz', rate_per_hour: 12 },
    { teacher_name: 'Sonia', rate_per_hour: 10 },
  ],
  tiers: [{ min_students: 6, max_students: 8, bonus_per_hour: 2 }],
  overrides: [],
  cancelledSessions: [],
};

describe('computeTeacherPay', () => {
  it('paga las horas y suma el incentivo solo con 6 asistentes o más', () => {
    const attendance = [...list(1, '2026-10-05', 5), ...list(1, '2026-10-19', 6)];
    // 1,5 h × 12 € + 1,5 h × 14 €
    expect(computeTeacherPay(2026, 10, { ...base, attendance })).toEqual({
      Luz: { hours: 3, sessions: 2, total: 39 },
    });
  });
  it('la sustituta cobra la sesión con su tarifa', () => {
    const overrides = [{ group_id: 1, session_date: '2026-10-05', substitute_teacher: 'Sonia' }];
    const attendance = list(1, '2026-10-05', 3);
    expect(computeTeacherPay(2026, 10, { ...base, attendance, overrides })).toEqual({
      Sonia: { hours: 1.5, sessions: 1, total: 15 },
    });
  });
  it('no cuenta sesiones canceladas, de otro mes ni las de reparto de ingresos', () => {
    const attendance = [
      ...list(1, '2026-10-05', 3),
      ...list(1, '2026-09-28', 3),
      ...list(2, '2026-10-02', 3),
    ];
    const cancelledSessions = [{ group_id: 1, session_date: '2026-10-05' }];
    expect(computeTeacherPay(2026, 10, { ...base, attendance, cancelledSessions })).toEqual({});
  });
});
