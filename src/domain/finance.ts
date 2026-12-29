import {
  PLAN_DISCOUNT,
  computeTotalFee,
  groupFeeIn,
  ownFeeOf,
  studentFeeOverride,
  withdrawalIsCurrent,
} from './fees';
import {
  computeRevenueShareForTeacher,
  computeTeacherPay,
  estimateTeacherPay,
} from './teacher-pay';
import { TEACHERS } from './teachers';

// =====================================================================================
// CONTABILIDAD — todo el cálculo del gráfico de ingresos y gastos vive aquí (función pura, testeable).
// Idea: por cada mes del año de negocio se calcula, por separado,
//   · lo CONFIRMADO (dinero ya validado / gasto ya apuntado / pago a profesoras ya generado)
//   · lo PREVISTO (pendiente de validar, de cobrar o todavía por llegar)
// y todo desglosado por origen para que ningún euro quede sin explicar.
// =====================================================================================
export const FIN_FIXED_CATEGORIES = ['Alquiler', 'Autónomos', 'Gestoría', 'Seguro'];

export const FIN_IN_REVIEW = ['uploaded', 'cash_reported', 'whatsapp'];

export const FIN_DEAD_STATUSES = ['rejected', 'cancelled', 'refunded'];

export function finKey(y, m) {
  return y * 12 + m;
}

export function finRound(n) {
  return Math.round((n || 0) * 100) / 100;
}

export function finNorm(s) {
  return String(s || '')
    .trim()
    .toLowerCase();
}

export function finKeyOfDate(iso) {
  return parseInt(iso.slice(0, 4)) * 12 + parseInt(iso.slice(5, 7));
}

export function computeFinanceByMonth(c) {
  const months = c.months,
    currentKey = c.currentKey,
    today = c.todayISO;
  const groups = c.groups || [],
    profiles = c.profiles || [];
  const zInc = () => ({ cuotas: 0, matricula: 0, bonos: 0, talleres: 0, cumples: 0 });
  const zExp = () => ({
    fijos: 0,
    otros: 0,
    profesoras: 0,
    ajustes: 0,
    talleresProf: 0,
    talleresMat: 0,
    cumplesProf: 0,
  });
  const zM = () => ({ transferencia: 0, efectivo: 0, otro: 0 });
  const rows = months.map((m) => {
    const key = finKey(m.year, m.month);
    return {
      year: m.year,
      month: m.month,
      key,
      status: key < currentKey ? 'past' : key === currentKey ? 'current' : 'future',
      inc: zInc(),
      incP: zInc(),
      exp: zExp(),
      expP: zExp(),
      mInc: zM(),
      mIncP: zM(),
      notes: [],
    };
  });
  const rowOf = (y, m) => rows.find((r) => r.year === y && r.month === m);
  const alerts = [];
  const add = (bucket, y, m, field, amount, method?: any) => {
    const r = rowOf(y, m);
    if (!r || !amount) return;
    r[bucket][field] += amount;
    if (bucket === 'inc' || bucket === 'incP') {
      const mk = bucket === 'inc' ? 'mInc' : 'mIncP';
      r[mk][method || 'otro'] += amount;
    }
  };
  // Medio de cobro: transferencia / efectivo / otro (bono regalo, Groupon, pago registrado a mano sin indicar medio…)
  const methodOfText = (t) =>
    t === 'efectivo' ? 'efectivo' : t === 'transferencia' ? 'transferencia' : 'otro';
  const ledgerIn = (c.cashLedger || [])
    .filter((l) => l.type === 'ingreso')
    .map((l) => ({ note: finNorm(l.note), amount: Number(l.amount) || 0, used: false }));
  const nameOf = (id) => {
    const p = profiles.find((x) => x.id === id);
    return p ? finNorm(p.display_name) : '';
  };
  function payMethod(head) {
    if (head.status === 'cash_reported' || head.reported_by) return 'efectivo';
    if (head.file_path || head.status === 'uploaded') return 'transferencia';
    // Pago registrado a mano: si hay un ingreso en la caja de efectivo con su nombre e importe, es efectivo
    const nm = nameOf(head.student_id);
    if (nm && (head.amount || 0) > 0) {
      const hit = ledgerIn.find(
        (l) => !l.used && Math.abs(l.amount - head.amount) < 0.01 && l.note.includes(nm),
      );
      if (hit) {
        hit.used = true;
        return 'efectivo';
      }
    }
    return 'otro';
  }

  // ---------- 1. INGRESOS POR CUOTAS Y MATRÍCULA (pagos de alumnos) ----------
  // Un pago de plan trimestral/anual llega como UNA fila con el total y otras con 0 (mismo justificante).
  // Se reparte a partes iguales entre los meses que cubre. Si hay varias filas con importe, cada una cuenta en su mes.
  function addBatches(list, bucket) {
    const batches = {};
    list.forEach((p) => {
      const k =
        p.student_id +
        '::' +
        (p.file_path || p.validated_date || p.upload_date || p.year + '-' + p.month);
      (batches[k] = batches[k] || []).push(p);
    });
    Object.values(batches).forEach((rs: any) => {
      const pos = rs.filter((r) => (r.amount || 0) > 0);
      if (pos.length === 1 && rs.length > 1) {
        const head = pos[0],
          mt = payMethod(head);
        const matr = Math.min(head.enrollment_fee_included || 0, head.amount);
        add(bucket, head.year, head.month, 'matricula', matr, mt);
        rs.forEach((r) =>
          add(bucket, r.year, r.month, 'cuotas', (head.amount - matr) / rs.length, mt),
        );
      } else {
        rs.forEach((r) => {
          const a = r.amount || 0,
            matr = Math.min(r.enrollment_fee_included || 0, a),
            mt = a > 0 ? payMethod(r) : 'otro';
          add(bucket, r.year, r.month, 'matricula', matr, mt);
          add(bucket, r.year, r.month, 'cuotas', a - matr, mt);
        });
      }
    });
  }
  const pays = c.payments || [];
  addBatches(
    pays.filter((p) => p.status === 'validated'),
    'inc',
  );
  addBatches(
    pays.filter((p) => FIN_IN_REVIEW.includes(p.status) && (p.amount || 0) > 0),
    'incP',
  );

  // ---------- 2. CUOTAS PREVISTAS (mes en curso y futuros): alumnado activo que aún no tiene pago ese mes ----------
  const leaveKey = {};
  (c.allWithdrawals || [])
    .filter((w) =>
      withdrawalIsCurrent(
        w,
        profiles.find((x) => x.id === w.student_id),
      ),
    )
    .forEach((w) => {
      const k = finKey(w.effective_year, w.effective_month);
      if (leaveKey[w.student_id] == null || k < leaveKey[w.student_id]) leaveKey[w.student_id] = k;
    });
  const startedBy = (g, key) => !g || !g.start_date || finKeyOfDate(g.start_date) <= key;
  function accountStartKey(s) {
    let k = 0;
    if (s.enrollment_start_year && s.enrollment_start_month)
      k = finKey(s.enrollment_start_year, s.enrollment_start_month);
    const g = groups.find((gg) => gg.id === s.group_id);
    if (g && g.start_date) k = Math.max(k, finKeyOfDate(g.start_date));
    return k;
  }
  function expectedFee(s, key) {
    const extraClasses = (c.extraEnrollments || [])
      .filter((e) => e.student_id === s.id)
      .map((e) => groups.find((g) => g.id === e.group_id))
      .filter((g) => g && startedBy(g, key))
      .reduce((t, g) => t + (g.fee || 0), 0);
    const family = (c.familyMembers || [])
      .filter((f) => f.parent_id === s.id)
      .filter((f) =>
        startedBy(
          groups.find((g) => g.id === f.group_id),
          key,
        ),
      )
      .reduce((t, f) => t + (f.fee || 0), 0);
    const extra = extraClasses + family;
    const mon = (s.payment_type || 'monthly') === 'monthly';
    if (mon) {
      const ov = studentFeeOverride(s.id, Math.floor((key - 1) / 12), ((key - 1) % 12) + 1);
      if (ov != null) return ov;
    }
    const ownF = mon
      ? groupFeeIn(ownFeeOf(s), s.group_id, Math.floor((key - 1) / 12), ((key - 1) % 12) + 1)
      : ownFeeOf(s);
    const total = computeTotalFee(extra ? [ownF, extra] : [ownF]);
    return total * (1 - (PLAN_DISCOUNT[s.payment_type || 'monthly'] || 0));
  }
  const coveredBy = {};
  pays
    .filter((p) => p.status === 'validated' || FIN_IN_REVIEW.includes(p.status))
    .forEach((p) => {
      const k = finKey(p.year, p.month);
      (coveredBy[k] = coveredBy[k] || new Set()).add(p.student_id);
    });
  const payers = profiles.filter((s) => s.role === 'student');
  rows.forEach((r) => {
    if (r.key < currentKey || r.month === 7 || r.month === 8) return; // jul-ago no hay clases semanales
    let est = 0;
    payers.forEach((s) => {
      if (accountStartKey(s) > r.key) return;
      if (leaveKey[s.id] != null && leaveKey[s.id] <= r.key) return;
      if (coveredBy[r.key] && coveredBy[r.key].has(s.id)) return;
      const hasClass = s.group_id || (c.extraEnrollments || []).some((e) => e.student_id === s.id);
      if (!hasClass && !(s.fee > 0)) return;
      est += expectedFee(s, r.key);
    });
    r.incP.cuotas += est;
  });

  // ---------- 3. BONOS (clases sueltas) ----------
  (c.flexPasses || []).forEach((f) => {
    if (!f.created_at || FIN_DEAD_STATUSES.includes(f.status)) return;
    const d = new Date(f.created_at);
    add(
      f.status === 'validated' ? 'inc' : 'incP',
      d.getFullYear(),
      d.getMonth() + 1,
      'bonos',
      f.price_paid || 0,
      methodOfText(f.payment_method),
    );
  });

  // ---------- 4. TALLERES (monográficos): ingresos por inscripciones, pago a la profesora y materiales ----------
  (c.workshops || []).forEach((w) => {
    if (!w.start_date) return;
    const y = parseInt(w.start_date.slice(0, 4)),
      m = parseInt(w.start_date.slice(5, 7));
    const regs = (c.workshopRegs || []).filter(
      (r) => r.workshop_id === w.id && !FIN_DEAD_STATUSES.includes(r.status),
    );
    const conf = regs
      .filter((r) => r.status === 'validated')
      .reduce((t, r) => t + (r.amount || 0), 0);
    const pend = regs
      .filter((r) => r.status !== 'validated')
      .reduce((t, r) => t + (r.amount || 0), 0);
    const pct = w.revenue_share_pct != null ? Number(w.revenue_share_pct) : 0.75;
    regs.forEach((r) =>
      add(
        r.status === 'validated' ? 'inc' : 'incP',
        y,
        m,
        'talleres',
        r.amount || 0,
        methodOfText(r.payment_method),
      ),
    );
    add('exp', y, m, 'talleresProf', conf * pct);
    add('expP', y, m, 'talleresProf', pend * pct);
    add('exp', y, m, 'talleresMat', Number(w.materials_cost) || 0);
  });

  // ---------- 5. TALLERES DE CUMPLEAÑOS: 75% para la profesora, como en Pago profesoras ----------
  (c.birthdayWorkshops || []).forEach((b) => {
    if (!b.event_date) return;
    const y = parseInt(b.event_date.slice(0, 4)),
      m = parseInt(b.event_date.slice(5, 7));
    const total = Number(b.total_price) || 0,
      dep = Number(b.deposit_amount) || 0;
    const paid = Math.min(
      total,
      (b.deposit_paid ? dep : 0) + (b.remainder_paid ? Math.max(0, total - dep) : 0),
    );
    add('inc', y, m, 'cumples', paid);
    add('incP', y, m, 'cumples', total - paid);
    const pay = total * 0.75;
    add(b.event_date <= today ? 'exp' : 'expP', y, m, 'cumplesProf', pay);
  });

  // ---------- 6. PROFESORAS DE CLASES SEMANALES ----------
  const names = [...new Set([...TEACHERS, ...groups.map((g) => g.teacher).filter(Boolean)])];
  rows.forEach((r) => {
    let real = 0,
      est = 0,
      share = 0;
    if (r.key <= currentKey) {
      const byT = computeTeacherPay(r.year, r.month, {
        groups,
        attendance: c.attendance || [],
        rates: c.rates || [],
        tiers: c.tiers || [],
        overrides: c.overrides || [],
        cancelledSessions: c.cancelledSessions || [],
      });
      real = Object.values<any>(byT).reduce((t, x) => t + x.total, 0);
    }
    const opts = {
      groups,
      profiles,
      extraEnrollments: c.extraEnrollments || [],
      familyMembers: c.familyMembers || [],
      rates: c.rates || [],
      tiers: c.tiers || [],
      cancelledSessions: c.cancelledSessions || [],
    };
    est = names.reduce((t, n) => t + estimateTeacherPay(n, r.year, r.month, opts).total, 0);
    share = names.reduce(
      (t, n) => t + computeRevenueShareForTeacher(n, r.year, r.month, opts).total,
      0,
    );
    if (r.status === 'future') {
      r.expP.profesoras += est + share;
    } else {
      r.exp.profesoras += real + share;
      if (r.status === 'current') r.expP.profesoras += Math.max(0, est - real);
      else if (est > 50 && real < est * 0.5)
        r.notes.push(
          `Solo hay asistencia registrada para ${Math.round(real)}€ de los ~${Math.round(est)}€ de clases previstas: puede faltar pasar lista y el gasto estaría infravalorado.`,
        );
    }
    (c.payAdjustments || [])
      .filter((a) => a.year === r.year && a.month === r.month)
      .forEach((a) => {
        r.exp.ajustes += Number(a.amount) || 0;
      });
  });

  // ---------- 7. GASTOS QUE APUNTAS EN LA PESTAÑA «GASTOS» ----------
  const recurring = c.recurringExpenses || [];
  const recSet = new Set(recurring.map((x) => finNorm(x.concept)));
  (c.expenses || []).forEach((e) => {
    const r = rowOf(e.year, e.month);
    if (!r) return;
    if (e.category === 'Profesoras') {
      r.notes.push(
        `Ignorado el gasto «${e.concept}» (${finRound(e.amount)}€, categoría Profesoras): el pago a profesoras ya se calcula solo y se contaría dos veces. Si es un extra, apúntalo como ajuste en Pago profesoras.`,
      );
      return;
    }
    const fixed =
      recSet.has(finNorm(e.concept)) ||
      FIN_FIXED_CATEGORIES.includes(e.category) ||
      /alquiler/i.test(e.concept || '');
    r.exp[fixed ? 'fijos' : 'otros'] += Number(e.amount) || 0;
  });
  const otrosClosed = rows.filter((r) => r.status === 'past');
  const otrosAvg = otrosClosed.length
    ? otrosClosed.reduce((t, r) => t + r.exp.otros, 0) / otrosClosed.length
    : 0;
  rows.forEach((r) => {
    const due = recurring.filter((x) => (x.months || []).includes(r.month));
    if (r.status === 'past') {
      due.forEach((x) => {
        const created = x.created_at
          ? finKey(parseInt(x.created_at.slice(0, 4)), parseInt(x.created_at.slice(5, 7)))
          : 0;
        const present = (c.expenses || []).some(
          (e) =>
            e.year === r.year && e.month === r.month && finNorm(e.concept) === finNorm(x.concept),
        );
        if (!present && r.key > created)
          r.notes.push(
            `Gasto recurrente «${(x.concept || '').trim()}» (${finRound(x.amount)}€) sin confirmar como real este mes: puede faltar apuntarlo.`,
          );
      });
      return;
    }
    due.forEach((x) => {
      const present =
        r.status === 'current' &&
        (c.expenses || []).some(
          (e) =>
            e.year === r.year && e.month === r.month && finNorm(e.concept) === finNorm(x.concept),
        );
      if (!present) r.expP.fijos += Number(x.amount) || 0;
    });
    r.expP.otros += r.status === 'current' ? Math.max(0, otrosAvg - r.exp.otros) : otrosAvg;
  });

  // ---------- 8. TOTALES ----------
  const sum = (o) => Object.values<any>(o).reduce((t, v) => t + v, 0);
  rows.forEach((r) => {
    Object.keys(r.inc).forEach((k) => {
      r.inc[k] = finRound(r.inc[k]);
      r.incP[k] = finRound(r.incP[k]);
    });
    Object.keys(r.exp).forEach((k) => {
      r.exp[k] = finRound(r.exp[k]);
      r.expP[k] = finRound(r.expP[k]);
    });
    Object.keys(r.mInc).forEach((k) => {
      r.mInc[k] = finRound(r.mInc[k]);
      r.mIncP[k] = finRound(r.mIncP[k]);
    });
    r.incomeConf = finRound(sum(r.inc));
    r.incomePrev = finRound(sum(r.incP));
    r.expenseConf = finRound(sum(r.exp));
    r.expensePrev = finRound(sum(r.expP));
    r.balanceConf = finRound(r.incomeConf - r.expenseConf);
    r.balanceTotal = finRound(r.incomeConf + r.incomePrev - r.expenseConf - r.expensePrev);
  });
  const upto = rows.filter((r) => r.key <= currentKey);
  const bySource = zInc();
  upto.forEach((r) =>
    Object.keys(bySource).forEach((k) => {
      bySource[k] += r.inc[k];
    }),
  );
  Object.keys(bySource).forEach((k) => {
    bySource[k] = finRound(bySource[k]);
  });
  const futureRows = rows.filter((r) => r.key >= currentKey);
  const totals: any = {
    ytdIncome: finRound(upto.reduce((t, r) => t + r.incomeConf, 0)),
    ytdExpense: finRound(upto.reduce((t, r) => t + r.expenseConf, 0)),
    forecastIncome: finRound(rows.reduce((t, r) => t + r.incomeConf + r.incomePrev, 0)),
    forecastExpense: finRound(rows.reduce((t, r) => t + r.expenseConf + r.expensePrev, 0)),
    futureIncome: finRound(futureRows.reduce((t, r) => t + r.incomePrev, 0)),
    futureExpense: finRound(futureRows.reduce((t, r) => t + r.expensePrev, 0)),
  };
  totals.ytdBalance = finRound(totals.ytdIncome - totals.ytdExpense);
  totals.forecastBalance = finRound(totals.forecastIncome - totals.forecastExpense);
  totals.otrosAvg = finRound(otrosAvg);
  return { rows, alerts, totals, bySource };
}

// ===== Gráfico de ingresos y gastos: barras apiladas por origen (talleres y cumpleaños con su propio color) =====
export const FIN_MOSTAZA = '#E9A800',
  FIN_NARANJA = '#E8833A';

export const FIN_INC_SEGS = [
  {
    k: 'cuotas',
    label: 'Cuotas, matrículas y bonos',
    color: '#3FAE6B',
    get: (o) => o.cuotas + o.matricula + o.bonos,
  },
  { k: 'talleres', label: 'Talleres (inscripciones)', color: FIN_MOSTAZA, get: (o) => o.talleres },
  { k: 'cumples', label: 'Talleres de cumpleaños', color: FIN_NARANJA, get: (o) => o.cumples },
];

export const FIN_EXP_SEGS = [
  { k: 'fijos', label: 'Gastos fijos y otros', color: '#9E2F2F', get: (o) => o.fijos + o.otros },
  {
    k: 'profesoras',
    label: 'Profesoras (clases semanales)',
    color: '#E05353',
    get: (o) => o.profesoras + o.ajustes,
  },
  {
    k: 'talleres',
    label: 'Talleres (profesora y materiales)',
    color: FIN_MOSTAZA,
    get: (o) => o.talleresProf + o.talleresMat,
  },
  { k: 'cumples', label: 'Cumpleaños (profesora)', color: FIN_NARANJA, get: (o) => o.cumplesProf },
];

export const FIN_DETAIL_INC = [
  ['cuotas', 'Cuotas de alumnos', null],
  ['matricula', 'Matrículas', null],
  ['bonos', 'Bonos (clases sueltas)', null],
  ['talleres', 'Talleres: inscripciones', FIN_MOSTAZA],
  ['cumples', 'Cumpleaños: talleres', FIN_NARANJA],
];

export const FIN_DETAIL_EXP = [
  ['fijos', 'Gastos fijos (alquiler, autónomos…)', null],
  ['otros', 'Otros gastos (luz, comunidad, limpieza…)', null],
  ['profesoras', 'Profesoras: clases semanales', null],
  ['ajustes', 'Profesoras: ajustes manuales', null],
  ['talleresProf', 'Talleres: pago a profesoras', FIN_MOSTAZA],
  ['talleresMat', 'Talleres: materiales', FIN_MOSTAZA],
  ['cumplesProf', 'Cumpleaños: pago a profesora', FIN_NARANJA],
];

export const FIN_METHODS = [
  ['transferencia', '🏦 Transferencia', '#2350A0'],
  ['efectivo', '💶 Efectivo', '#2E8B57'],
  ['otro', '❔ Otros / sin indicar medio', '#B8BFCC'],
];

export function finHatch(c) {
  return `repeating-linear-gradient(45deg, ${c}, ${c} 3px, rgba(255,255,255,.8) 3px, rgba(255,255,255,.8) 6px)`;
}

export function finFmt(n, cents?: any) {
  const v = cents ? Math.round((n || 0) * 100) / 100 : Math.round(n || 0);
  return (
    v.toLocaleString('es-ES', cents ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}) +
    '€'
  );
}

export const EXPENSE_CATEGORIES = [
  'Alquiler',
  'Autónomos',
  'Transporte',
  'Hacienda',
  'Gestoría',
  'Seguro',
  'Luz',
  'Gas',
  'Móvil',
  'Agua',
  'Limpieza',
  'Comunidad',
  'Profesoras',
  'Materiales',
  'Otros',
];

export const HIST_CATEGORY_LABELS = {
  alquiler: 'Alquiler',
  autonomos: 'Autónomos',
  transporte: 'Transporte',
  hacienda: 'Hacienda',
  gestoria: 'Gestoría',
  seguro: 'Seguro',
  luz: 'Luz',
  gas: 'Gas',
  movil: 'Móvil',
  agua: 'Agua',
  limpieza: 'Limpieza',
  comunidad: 'Comunidad',
  materiales: 'Materiales',
};
