import { beforeEach, describe, expect, it } from 'vitest';
import {
  adjustedMonthlyTotal,
  computeDueMonth,
  computePlanTotal,
  computeTotalFee,
  monthsForPlan,
  newStudentEnrollmentFee,
  olderPendingMonths,
  ownFeeOf,
  setFeeAdjustments,
} from './fees';

const paid = (year: number, month: number) => ({ year, month, status: 'validated' });

beforeEach(() => setFeeAdjustments([]));

describe('computeTotalFee', () => {
  it('una sola clase se cobra entera', () => {
    expect(computeTotalFee([60])).toBe(60);
  });
  it('dos clases llevan un 5 % de descuento, redondeado a céntimos', () => {
    expect(computeTotalFee([60, 45])).toBe(99.75);
    expect(computeTotalFee([60, 45.55])).toBe(100.27);
  });
  it('una cuota a 0 (titular sin clase propia) no activa el descuento', () => {
    expect(computeTotalFee([0, 45])).toBe(45);
    expect(computeTotalFee([null, 45])).toBe(45);
  });
});

describe('planes de pago', () => {
  it('el trimestral cubre lo que queda de su bloque', () => {
    expect(monthsForPlan('quarterly', 2026, 10).map((m) => m.month)).toEqual([10, 11, 12]);
    expect(monthsForPlan('quarterly', 2027, 1).map((m) => m.month)).toEqual([1, 2, 3]);
  });
  it('el anual llega hasta junio y cruza de año', () => {
    const months = monthsForPlan('annual', 2026, 9);
    expect(months).toHaveLength(10);
    expect(months.at(-1)).toEqual({ year: 2027, month: 6 });
  });
  it('aplica el descuento del plan una sola vez', () => {
    expect(computePlanTotal(60, 'monthly', 2026, 10)).toBe(60);
    expect(computePlanTotal(60, 'quarterly', 2026, 9)).toBe(228); // 4 × 60 − 5 %
    expect(computePlanTotal(60, 'annual', 2026, 9)).toBe(558); // 10 × 60 − 7 %
  });
});

describe('ajustes de cuota de un mes', () => {
  const parts = [{ fee: 60, gid: 3 }];

  it('el de un grupo es un porcentaje y solo vale ese mes', () => {
    setFeeAdjustments([{ group_id: 3, year: 2026, month: 10, percent: 50 }]);
    expect(adjustedMonthlyTotal('a', 'monthly', 2026, 10, parts)).toBe(30);
    expect(adjustedMonthlyTotal('a', 'monthly', 2026, 11, parts)).toBe(60);
  });
  it('el de una alumna manda sobre el del grupo', () => {
    setFeeAdjustments([
      { group_id: 3, year: 2026, month: 10, percent: 50 },
      { student_id: 'a', year: 2026, month: 10, amount: 12 },
    ]);
    expect(adjustedMonthlyTotal('a', 'monthly', 2026, 10, parts)).toBe(12);
  });
  it('no toca a quien paga por trimestre o por curso', () => {
    setFeeAdjustments([{ group_id: 3, year: 2026, month: 10, percent: 50 }]);
    expect(adjustedMonthlyTotal('a', 'quarterly', 2026, 10, parts)).toBe(60);
  });
});

describe('mes que toca pagar', () => {
  const profile = { enrollment_start_year: 2026, enrollment_start_month: 9 };

  it('sin pagos, el mes en curso', () => {
    expect(computeDueMonth(profile, [])).toEqual({ year: 2026, month: 10 });
  });
  it('con el mes en curso validado, el siguiente', () => {
    expect(computeDueMonth(profile, [paid(2026, 10)])).toEqual({ year: 2026, month: 11 });
  });
  it('un justificante sin validar no cuenta como pagado', () => {
    const uploaded = [{ year: 2026, month: 10, status: 'uploaded' }];
    expect(computeDueMonth(profile, uploaded)).toEqual({ year: 2026, month: 10 });
  });
  it('quien empieza más adelante paga desde su primer mes', () => {
    const later = { enrollment_start_year: 2027, enrollment_start_month: 1 };
    expect(computeDueMonth(later, [])).toEqual({ year: 2027, month: 1 });
  });
  it('avisa de los meses anteriores sin pagar', () => {
    expect(olderPendingMonths(profile, [], { year: 2026, month: 10 })).toEqual([
      { year: 2026, month: 9 },
    ]);
    expect(olderPendingMonths(profile, [paid(2026, 9)], { year: 2026, month: 10 })).toEqual([]);
  });
});

describe('otras reglas', () => {
  it('la matrícula no se cobra a quien ya la tiene ni a quien viene del curso anterior', () => {
    expect(newStudentEnrollmentFee({ created_at: '2026-09-10' })).toBe(10);
    expect(newStudentEnrollmentFee({ enrollment_fee: 10 })).toBeNull();
    expect(newStudentEnrollmentFee({ enrollment_fee_paid: true })).toBeNull();
    expect(newStudentEnrollmentFee({ created_at: '2025-10-01' })).toBeNull();
  });
  it('un titular sin clase propia no tiene cuota propia', () => {
    expect(ownFeeOf({ fee: 45, group_id: null, enrollment_mode: 'fixed' })).toBe(0);
    expect(ownFeeOf({ fee: 60, group_id: null, enrollment_mode: 'flex' })).toBe(60);
  });
});
