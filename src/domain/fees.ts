import { SCHOOL_MONTHS, TRIMESTRE_BLOCKS } from './course';
import { CM, CY, todayISO } from './dates';
import { COURSE_START, COURSE_START_YEAR, STANDARD_ENROLLMENT_FEE } from './settings';

export const MULTI_CLASS_DISCOUNT = 0.05;

export function computeTotalFee(fees) {
  const sum = fees.reduce((s, f) => s + (f || 0), 0);
  // El descuento por varias clases solo cuenta clases con cuota real (un titular sin clase propia, con cuota 0, no lo activa)
  if (fees.filter((f) => (f || 0) > 0).length >= 2)
    return Math.round(sum * (1 - MULTI_CLASS_DISCOUNT) * 100) / 100;
  return sum;
}

export const PLAN_DISCOUNT = {
  monthly: 0,
  quarterly: 0.05,
  annual: 0.07,
};

// ---- Ajustes de cuota de un mes concreto (tabla fee_adjustments). Solo afectan a quien paga por meses. ----
// Una suscripción flexible solo se ve afectada por bajas flexibles (sin grupo). Una baja antigua de una clase fija
// (p. ej. de quien luego volvió con suscripción flexible) no debe cortar su suscripción actual.
export function withdrawalIsCurrent(w, prof) {
  return !(prof && prof.enrollment_mode === 'flex' && w.group_id != null);
}

// Cuota propia de una cuenta: solo cuenta si tiene clase propia (o es flexible). Un titular sin clase que paga por un familiar no suma cuota propia.
export function ownFeeOf(p) {
  return p && (p.group_id || p.enrollment_mode === 'flex') ? p.fee || 0 : 0;
}

export let FEE_ADJ = [];

export let FEE_ADJ_VERSION = 0;

export const FEE_ADJ_LISTENERS = new Set<(version: number) => void>();

export function setFeeAdjustments(rows) {
  FEE_ADJ = rows || [];
  FEE_ADJ_VERSION++;
  FEE_ADJ_LISTENERS.forEach((fn) => {
    try {
      fn(FEE_ADJ_VERSION);
    } catch (e) {}
  });
}

export function groupFeeIn(fee, gid, y, m) {
  if (gid == null) return fee || 0;
  const a = FEE_ADJ.find((x) => x.group_id === gid && x.year === y && x.month === m);
  return a ? Math.round((fee || 0) * Number(a.percent)) / 100 : fee || 0;
}

export function studentFeeOverride(sid, y, m) {
  const a = FEE_ADJ.find((x) => x.student_id === sid && x.year === y && x.month === m);
  return a ? Number(a.amount) : null;
}

// parts = [{fee, gid}]: cuota de cada clase (gid = su grupo, para aplicar el ajuste del grupo si lo hay)
export function adjustedMonthlyTotal(sid, plan, y, m, parts) {
  if ((plan || 'monthly') !== 'monthly') return computeTotalFee(parts.map((x) => x.fee));
  const ov = studentFeeOverride(sid, y, m);
  if (ov != null) return ov;
  return computeTotalFee(parts.map((x) => groupFeeIn(x.fee, x.gid, y, m)));
}

export function monthsForPlan(planType, year, month) {
  const idx = SCHOOL_MONTHS.findIndex((m) => m.year === year && m.month === month);
  if (idx === -1)
    return [
      {
        year,
        month,
      },
    ];
  if (planType === 'monthly')
    return [
      {
        year,
        month,
      },
    ];
  if (planType === 'annual') return SCHOOL_MONTHS.slice(idx);
  const block = TRIMESTRE_BLOCKS.find((b) => b.some((m) => m.year === year && m.month === month));
  const bIdx = block.findIndex((m) => m.year === year && m.month === month);
  return block.slice(bIdx);
}

export function computePlanTotal(monthlyFee, planType, year, month) {
  const months = monthsForPlan(planType, year, month);
  const discount = PLAN_DISCOUNT[planType] || 0;
  return Math.round(monthlyFee * months.length * (1 - discount) * 100) / 100;
}

export function computeDueMonth(profile, paymentsOfStudent) {
  const courseAwareY = todayISO < COURSE_START ? COURSE_START_YEAR : CY;
  const courseAwareM = todayISO < COURSE_START ? parseInt(COURSE_START.slice(5, 7)) : CM;
  let startY, startM;
  if (!profile.enrollment_start_year) {
    startY = courseAwareY;
    startM = courseAwareM;
  } else {
    const a = profile.enrollment_start_year * 12 + profile.enrollment_start_month;
    const b = courseAwareY * 12 + courseAwareM;
    if (a >= b) {
      startY = profile.enrollment_start_year;
      startM = profile.enrollment_start_month;
    } else {
      startY = courseAwareY;
      startM = courseAwareM;
    }
  }
  if (!paymentsOfStudent || paymentsOfStudent.length === 0)
    return {
      year: startY,
      month: startM,
    };
  const idx = SCHOOL_MONTHS.findIndex((m) => m.year === startY && m.month === startM);
  const searchFrom = idx === -1 ? SCHOOL_MONTHS : SCHOOL_MONTHS.slice(idx);
  for (const m of searchFrom) {
    const p = paymentsOfStudent.find((pp) => pp.year === m.year && pp.month === m.month);
    if (!p || p.status !== 'validated')
      return {
        year: m.year,
        month: m.month,
      };
  }
  return null; // ya no queda ningún mes de este curso pendiente de pago
}

// Meses anteriores al "mes a cobrar" que siguen sin pagar (para no marcar noviembre cuando octubre está pendiente).
// Solo mira desde que el alumno existe en la app / empezó, y dentro del curso.
export function olderPendingMonths(profile, paymentsOfStudent, due) {
  if (!due) return [];
  const idxDue = SCHOOL_MONTHS.findIndex((m) => m.year === due.year && m.month === due.month);
  if (idxDue <= 0) return [];
  let startKey = 0;
  if (profile.enrollment_start_year)
    startKey = Math.max(
      startKey,
      profile.enrollment_start_year * 12 + (profile.enrollment_start_month || 1),
    );
  if (profile.created_at) {
    const c = new Date(profile.created_at);
    startKey = Math.max(startKey, c.getFullYear() * 12 + (c.getMonth() + 1));
  }
  return SCHOOL_MONTHS.slice(0, idxDue)
    .filter((m) => m.year * 12 + m.month >= startKey)
    .filter((m) => {
      const pay = (paymentsOfStudent || []).find(
        (pp) => pp.year === m.year && pp.month === m.month,
      );
      return !pay || pay.status !== 'validated';
    });
}

export const FLEX_MONTHLY_FEE = 60;

export const FLEX_MONTHLY_SESSIONS = 4;

// Matrícula de una alumna nueva que completa su alta DESPUÉS de crearse la cuenta (desde su panel).
// Devuelve el importe a registrar, o null si no hay que tocar nada (ya la tiene definida, o es de un curso anterior).
export function newStudentEnrollmentFee(profile) {
  // Vacía o a 0 sin pagar = todavía no definida (la base de datos puede dejar 0 por defecto). Una matrícula ya positiva o pagada no se toca.
  if (profile.enrollment_fee > 0 || profile.enrollment_fee_paid) return null;
  if (profile.created_at && profile.created_at.slice(0, 10) < `${COURSE_START_YEAR}-07-01`)
    return null;
  const augustNow = new Date().getMonth() + 1 === 8;
  return augustNow ? 0 : STANDARD_ENROLLMENT_FEE;
}

export const BONO_PRICES = {
  bono5: {
    sessions: 5,
    price: 85,
  },
  bono10: {
    sessions: 10,
    price: 160,
  },
};

export function paymentMethodLabel(p) {
  if (p.status === 'cash_reported' || (p.status === 'validated' && p.reported_by))
    return '💶 Efectivo';
  if (p.status === 'whatsapp') return '📱 WhatsApp';
  if (p.filename === 'Sin cuota (dirección)') return '➖ Ese mes no tenía que abonar nada';
  if (p.filename === 'Pago manual (dirección)') return '✍️ Registrado manualmente';
  if (p.file_path || p.status === 'uploaded') return '🏦 Transferencia';
  return '—';
}
