import { addDaysISO, CM, CY, MN, todayISO } from '../../domain/dates';
import type { DemoData, Row } from './memory-client';

// Academia ficticia para la demo y los E2E. Ninguna persona es real. Las fechas parten de hoy para
// que siempre haya algo que ver; los E2E congelan el reloj (e2e/fixtures).

/** Contraseña de todas las cuentas de la demo */
export const DEMO_PASSWORD = 'canvas-demo';

const student = (n: number, name: string, extra: Row): Row => ({
  id: `alumno-${n}`,
  role: 'student',
  display_name: name,
  email: `alumno${n}@demo.canvas`,
  birthdate: '1990-05-20',
  student_status: 'actual',
  enrollment_month: 'Septiembre 2026',
  enrollment_start_year: 2026,
  enrollment_start_month: 9,
  enrollment_mode: 'fixed',
  payment_type: 'monthly',
  preferred_payment_method: 'transferencia',
  enrollment_fee: 10,
  enrollment_fee_paid: true,
  group_id: null,
  fee: 0,
  guardian_name: null,
  guardian_phone: `60000000${n}`,
  guardian_email: null,
  how_found_us: 'Instagram',
  privacy_consent: true,
  privacy_consent_at: '2026-09-01T10:00:00Z',
  conditions_accepted: true,
  conditions_accepted_at: '2026-09-01T10:00:00Z',
  conditions_signature: name,
  pending_enrollment_mode: null,
  pending_mode_year: null,
  pending_mode_month: null,
  last_dashboard_visit: null,
  created_at: '2026-09-01T10:00:00Z',
  ...extra,
});

const group = (id: number, name: string, extra: Row): Row => ({
  id,
  name,
  level: null,
  active: true,
  start_date: '2026-09-09',
  min_age: null,
  max_age: null,
  max_capacity: 8,
  students: [],
  current_count: 0,
  pay_model: 'hourly',
  revenue_share_pct: null,
  created_at: '2026-07-01T10:00:00Z',
  ...extra,
});

/** Último día anterior a hoy que cae en ese día de la semana (1 = lunes) */
function lastWeekday(day: number): string {
  let date = addDaysISO(todayISO, -1);
  while (((new Date(`${date}T00:00:00`).getDay() + 6) % 7) + 1 !== day) date = addDaysISO(date, -1);
  return date;
}

export function createDemoData(): DemoData {
  const groups = [
    group(1, 'Dibujo y Pintura Infantil', {
      day: 1,
      time_start: '17:00',
      time_end: '18:30',
      teacher: 'Luz',
      fee: 45,
      min_age: 6,
      max_age: 11,
    }),
    group(2, 'Dibujo y Pintura Juvenil', {
      day: 2,
      time_start: '17:30',
      time_end: '19:00',
      teacher: 'Luz',
      fee: 48,
      min_age: 12,
      max_age: 17,
    }),
    group(3, 'Dibujo y Pintura Adultos', {
      day: 3,
      time_start: '19:00',
      time_end: '21:00',
      teacher: 'Sonia',
      fee: 60,
    }),
    group(4, 'Acuarela', {
      day: 4,
      time_start: '10:30',
      time_end: '12:30',
      teacher: 'Magaly',
      fee: 60,
    }),
    group(5, 'Aerografía', {
      day: 5,
      time_start: '18:00',
      time_end: '20:00',
      teacher: 'Inge',
      fee: 80,
      max_capacity: 4,
      pay_model: 'revenue_share',
      revenue_share_pct: 0.75,
    }),
  ];

  const students = [
    student(1, 'Clara Demo Ruiz', { group_id: 3, fee: 60 }),
    student(2, 'Mateo Demo Gil', {
      group_id: 1,
      fee: 45,
      birthdate: '2017-03-14',
      guardian_name: 'Ana Demo Gil',
      guardian_email: 'ana@demo.canvas',
    }),
    student(3, 'Vera Demo Soto', {
      group_id: 1,
      fee: 45,
      birthdate: '2016-11-02',
      guardian_name: 'Luis Demo Soto',
    }),
    student(4, 'Hugo Demo Vega', {
      group_id: 2,
      fee: 48,
      birthdate: '2012-01-25',
      guardian_name: 'Eva Demo Vega',
      payment_type: 'quarterly',
    }),
    student(5, 'Irene Demo Lara', { group_id: 3, fee: 60, preferred_payment_method: 'efectivo' }),
    student(6, 'Pablo Demo Mora', { enrollment_mode: 'flex', fee: 60 }),
    student(7, 'Nora Demo Cano', { group_id: 4, fee: 60, enrollment_fee_paid: false }),
    student(8, 'Bruno Demo Rey', { group_id: 5, fee: 80 }),
  ];
  const studentGroups = [
    { id: 1, student_id: 'alumno-5', group_id: 4, created_at: '2026-09-15T10:00:00Z' },
  ];
  const familyMembers = [
    {
      id: 1,
      parent_id: 'alumno-1',
      display_name: 'Leo Demo Ruiz',
      birthdate: '2018-06-08',
      group_id: 1,
      fee: 45,
      created_at: '2026-09-10T10:00:00Z',
    },
  ];
  groups.forEach((g) => {
    g.current_count = [...students, ...studentGroups, ...familyMembers].filter(
      (x) => x.group_id === g.id,
    ).length;
  });

  // Cuotas: los meses pasados del curso, validados; el mes en curso, de todo un poco
  const payments: Row[] = [];
  const monthly: Record<string, number> = {
    'alumno-1': 99.75,
    'alumno-2': 45,
    'alumno-3': 45,
    'alumno-5': 114,
    'alumno-6': 60,
    'alumno-7': 60,
    'alumno-8': 80,
  };
  const current = [
    'validated',
    'uploaded',
    'cash_reported',
    null,
    'validated',
    'whatsapp',
    'validated',
  ];
  const pay = (sid: string, year: number, month: number, amount: number, status: string) => {
    const date = `${year}-${String(month).padStart(2, '0')}-03`;
    payments.push({
      id: payments.length + 1,
      student_id: sid,
      year,
      month,
      amount,
      status,
      upload_date: date,
      validated_date: status === 'validated' ? date : null,
      filename: status === 'cash_reported' ? 'Efectivo' : 'transferencia.pdf',
      file_path: null,
      reported_by: null,
      enrollment_fee_included: month === 9 ? 10 : 0,
      created_at: `${date}T09:00:00Z`,
    });
  };
  for (let key = 2026 * 12 + 9; key < CY * 12 + CM && key <= 2027 * 12 + 6; key++) {
    const month = ((key - 1) % 12) + 1;
    const year = (key - month) / 12;
    Object.entries(monthly).forEach(([sid, amount]) => pay(sid, year, month, amount, 'validated'));
  }
  Object.entries(monthly).forEach(([sid, amount], i) => {
    const status = current[i];
    if (status) pay(sid, CY, CM, amount, status);
  });
  [9, 10, 11, 12].forEach((m) => pay('alumno-4', 2026, m, 45.6, 'validated'));

  // Asistencia de las tres últimas semanas
  const attendance: Row[] = [];
  groups.forEach((g) => {
    const names = [...students, ...familyMembers]
      .filter((s) => s.group_id === g.id)
      .map((s) => s.display_name);
    [0, 7, 14].forEach((back) => {
      const session_date = addDaysISO(lastWeekday(g.day), -back);
      if (session_date < g.start_date) return;
      names.forEach((student_name, i) =>
        attendance.push({
          id: attendance.length + 1,
          group_id: g.id,
          session_date,
          student_name,
          status: (i + back) % 5 === 4 ? 'ab' : 'pr',
        }),
      );
    });
  });

  const now = new Date().toISOString();
  const staff = (id: string, name: string, role: string, extra: Row = {}): Row => ({
    id,
    role,
    display_name: name,
    email: `${id}@demo.canvas`,
    last_dashboard_visit: null,
    created_at: '2026-07-01T10:00:00Z',
    ...extra,
  });
  const profiles = [
    staff('direccion', 'Dirección Demo', 'ceo'),
    staff('profesora', 'Luz', 'teacher', { teacher_name: 'Luz' }),
    ...students,
  ];

  return {
    users: profiles.map((p) => ({ id: p.id, email: p.email, password: DEMO_PASSWORD })),
    tables: {
      app_settings: [
        { key: 'standard_enrollment_fee', value: '10' },
        { key: 'course_start', value: '2026-09-09' },
        { key: 'course_end', value: '2027-06-30' },
        { key: 'iban', value: 'ES00 0000 0000 0000 0000 0000' },
        { key: 'academy_whatsapp', value: '34600000000' },
      ],
      profiles,
      groups,
      student_groups: studentGroups,
      family_members: familyMembers,
      payments,
      attendance,
      fee_adjustments: [],
      flex_passes: [
        {
          id: 1,
          student_id: 'alumno-6',
          pass_type: 'bono5',
          total_sessions: 5,
          sessions_used: 1,
          price_paid: 85,
          payment_method: 'efectivo',
          file_path: null,
          status: 'validated',
          valid_until: addDaysISO(todayISO, 60),
          created_at: '2026-09-20T10:00:00Z',
        },
      ],
      session_bookings: [],
      session_cancellations: [
        {
          id: 1,
          student_id: 'alumno-1',
          group_id: 3,
          session_date: lastWeekday(3),
          created_at: now,
        },
      ],
      family_session_cancellations: [],
      cancelled_sessions: [],
      session_teacher_overrides: [],
      manual_recovery_credits: [],
      withdrawal_requests: [],
      class_notes: [
        {
          id: 1,
          group_id: 3,
          teacher_name: 'Sonia',
          message: 'El próximo día empezamos bodegón: traed un trapo viejo.',
          created_at: now,
        },
      ],
      material_requests: [
        {
          id: 1,
          item_name: 'Óleo blanco de titanio',
          urgency: 'alta',
          requested_by: 'Luz',
          bought: false,
          created_at: now,
        },
      ],
      materials: [
        {
          id: 1,
          name: 'Bloc de acuarela A4',
          category: 'Papel',
          price: 12.5,
          stock: 6,
          active: true,
          photo_path: null,
        },
        {
          id: 2,
          name: 'Set de pinceles',
          category: 'Pinceles',
          price: 18,
          stock: 2,
          active: true,
          photo_path: null,
        },
      ],
      class_supply_list: [
        { id: 1, class_name: 'Acuarela', item_name: 'Bloc de acuarela', notes: null },
      ],
      material_orders: [],
      workshops: [
        {
          id: 1,
          name: 'Taller de cianotipia',
          type: 'adultos',
          description: 'Una mañana revelando con luz solar.',
          teacher: 'Magaly',
          start_date: addDaysISO(todayISO, 20),
          end_date: addDaysISO(todayISO, 20),
          time_start: '11:00',
          time_end: '13:00',
          fee: 35,
          max_students: 10,
          materials_cost: 5,
          sibling_discount_pct: 0,
          revenue_share_pct: 0.75,
          poster_path: null,
          active: true,
        },
      ],
      workshop_registrations: [
        {
          id: 1,
          workshop_id: 1,
          student_name: 'Irene Demo Lara',
          phone: '600000005',
          payment_method: 'transferencia',
          amount: 35,
          status: 'uploaded',
          file_path: null,
          created_at: now,
        },
      ],
      birthday_workshop_types: [
        {
          id: 1,
          name: 'Cumple pintor',
          description: 'Lienzo para cada peque.',
          duration_hours: 2,
          price_tier1: 20,
          price_tier2: 18,
          price_tier3: 16,
          min_children: 5,
          max_children: 12,
          adolescent_supplement: 3,
          active: true,
          sort_order: 1,
        },
      ],
      birthday_workshops: [
        {
          id: 1,
          workshop_type_id: 1,
          event_date: addDaysISO(todayISO, 12),
          num_children: 8,
          num_adolescents: 0,
          children_age: '7',
          total_price: 144,
          teacher: 'Luz',
          deposit_amount: 50,
          deposit_paid: true,
          remainder_paid: false,
          contact_name: 'Ana Demo Gil',
          contact_phone: '600000002',
          notes: null,
          created_at: now,
        },
      ],
      art_challenge_months: [
        {
          id: 1,
          year: CY,
          month: CM,
          artist_name: 'Hilma af Klint',
          intro_text: `El reto de ${MN[CM].toLowerCase()}.`,
          active: true,
        },
      ],
      art_challenge_facts: [
        {
          id: 1,
          month_id: 1,
          publish_date: todayISO,
          text: 'Pintó abstracción antes que Kandinsky.',
          image_path: null,
        },
      ],
      gift_vouchers: [
        {
          id: 1,
          code: 'CANVAS-DEMO',
          source: 'app',
          voucher_type: 'libre',
          type: 'libre',
          amount: 40,
          buyer_name: 'Eva Demo Vega',
          buyer_email: 'eva@demo.canvas',
          recipient_name: 'Hugo',
          message: '¡A pintar!',
          paid: true,
          redeemed: false,
          expires_at: `${addDaysISO(todayISO, 300)}T00:00:00Z`,
          sent_at: now,
          created_at: now,
        },
        {
          id: 2,
          code: 'CANVAS-PEND',
          source: 'app',
          voucher_type: 'libre',
          type: 'libre',
          amount: 60,
          buyer_name: 'Luis Demo Soto',
          buyer_email: 'luis@demo.canvas',
          recipient_name: 'Vera',
          message: '',
          paid: false,
          redeemed: false,
          expires_at: null,
          sent_at: null,
          created_at: now,
        },
      ],
      cash_ledger: [
        {
          id: 1,
          type: 'ingreso',
          amount: 60,
          created_by: 'dirección',
          note: 'Cuota en efectivo',
          created_at: now,
        },
      ],
      expenses: [
        {
          id: 1,
          concept: 'Alquiler del local',
          category: 'Alquiler',
          amount: 300,
          month: CM,
          year: CY,
          created_at: now,
        },
        {
          id: 2,
          concept: 'Papel y pinceles',
          category: 'Materiales',
          amount: 42.3,
          month: CM,
          year: CY,
          created_at: now,
        },
      ],
      recurring_expenses: [
        {
          id: 1,
          concept: 'Alquiler del local',
          amount: 300,
          months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        },
      ],
      historical_finance: [
        {
          id: 1,
          year: 2025,
          month: 10,
          total_ingresos: 900,
          total_gastos: 640,
          balance: 260,
          alquiler: 300,
          luz: 40,
        },
        {
          id: 2,
          year: 2026,
          month: 1,
          total_ingresos: 980,
          total_gastos: 650,
          balance: 330,
          alquiler: 300,
          luz: 55,
        },
      ],
      teacher_rates: ['Luz', 'Sonia', 'Magaly'].map((teacher_name, i) => ({
        id: i + 1,
        teacher_name,
        rate_per_hour: 12,
      })),
      incentive_tiers: [{ id: 1, min_students: 6, max_students: 8, bonus_per_hour: 2 }],
      teacher_pay_adjustments: [],
      cleaning_requests: [
        {
          id: 1,
          area: 'Mesas',
          note: 'Manchas de óleo',
          requested_by: 'Luz',
          resolved: false,
          created_at: now,
        },
      ],
      key_cabinet_code: [{ id: 1, code: '0000', updated_by: 'dirección', updated_at: now }],
    },
  };
}
