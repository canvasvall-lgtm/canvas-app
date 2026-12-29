import { useEffect, useState } from 'react';
import { sbAll } from '../../core/data/queries';
import { sb } from '../../core/supabase';
import { getCEONotifications } from '../../domain/notifications';
import { BottomNav } from '../../shared/BottomNav';
import { Logo } from '../../shared/Logo';
import { NotificationBell } from '../../shared/NotificationBell';
import { ConditionsAndPricingView } from '../comun/ConditionsAndPricingView';
import { HelpGuide } from '../comun/HelpGuide';
import { DataAuditView } from './alumnado/DataAuditView';
import { GroupsView } from './alumnado/GroupsView';
import { StatsView } from './alumnado/StatsView';
import { StudentsDirectoryView } from './alumnado/StudentsDirectoryView';
import { WeeklyDetailView } from './alumnado/WeeklyDetailView';
import { ExpensesView } from './economico/ExpensesView';
import { ExportView } from './economico/ExportView';
import { HistoricalFinanceView } from './economico/HistoricalFinanceView';
import { PaymentsView } from './economico/PaymentsView';
import { CEODashboard } from './inicio/CEODashboard';
import { ArtChallengeManagerView } from './otros/ArtChallengeManagerView';
import { BirthdayWorkshopsView } from './otros/BirthdayWorkshopsView';
import { CleaningView } from './otros/CleaningView';
import { KeyCodeCard } from './otros/KeyCodeCard';
import { MaterialsShopCEOView } from './otros/MaterialsShopCEOView';
import { SettingsView } from './otros/SettingsView';
import { VouchersView } from './otros/VouchersView';
import { WorkshopsView } from './otros/WorkshopsView';
import { TeacherPayView } from './profesoras/TeacherPayView';

export function CEOApp({ profile, onLogout }) {
  const [tab, setTabRaw] = useState(() => sessionStorage.getItem('canvas_tab_ceo') || 'dashboard');
  function setTab(t) {
    setTabRaw(t);
    try {
      sessionStorage.setItem('canvas_tab_ceo', t);
    } catch (e) {}
  }
  const [groups, setGroups] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [payments, setPayments] = useState([]);
  const [pendingVouchers, setPendingVouchers] = useState(0);
  const [expenses, setExpenses] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [rates, setRates] = useState([]);
  const [tiers, setTiers] = useState([]);
  const [extraEnrollments, setExtraEnrollments] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [allWithdrawals, setAllWithdrawals] = useState([]);
  const [cancelledSessions, setCancelledSessions] = useState([]);
  const [overrides, setOverrides] = useState([]);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [recurringExpenses, setRecurringExpenses] = useState([]);
  const [flexPasses, setFlexPasses] = useState([]);
  const [workshopRegs, setWorkshopRegs] = useState([]);
  const [workshops, setWorkshops] = useState([]);
  const [birthdayWorkshops, setBirthdayWorkshops] = useState([]);
  const [payAdjustments, setPayAdjustments] = useState([]);
  const [cashLedger, setCashLedger] = useState([]);
  async function load() {
    await Promise.all([
      sb
        .from('groups')
        .select('*')
        .order('day')
        .then(({ data }) => setGroups(data || [])),
      sb
        .from('profiles')
        .select('*')
        .then(({ data }) => setProfiles(data || [])),
      sbAll('payments').then(({ data }) => setPayments(data || [])),
      sb
        .from('expenses')
        .select('*')
        .then(({ data }) => setExpenses(data || [])),
      sbAll('attendance').then(({ data }) => setAttendance(data || [])),
      sb
        .from('teacher_rates')
        .select('*')
        .then(({ data }) => setRates(data || [])),
      sb
        .from('incentive_tiers')
        .select('*')
        .then(({ data }) => setTiers(data || [])),
      sb
        .from('student_groups')
        .select('*')
        .then(({ data }) => setExtraEnrollments(data || [])),
      sb
        .from('withdrawal_requests')
        .select('*')
        .eq('status', 'pending')
        .then(({ data }) => setWithdrawals(data || [])),
      sb
        .from('withdrawal_requests')
        .select('*')
        .then(({ data }) => setAllWithdrawals(data || [])),
      sb
        .from('cancelled_sessions')
        .select('*')
        .then(({ data }) => setCancelledSessions(data || [])),
      sb
        .from('session_teacher_overrides')
        .select('*')
        .then(({ data }) => setOverrides(data || [])),
      sb
        .from('family_members')
        .select('*')
        .then(({ data }) => setFamilyMembers(data || [])),
      sb
        .from('recurring_expenses')
        .select('*')
        .then(({ data }) => setRecurringExpenses(data || [])),
      sb
        .from('flex_passes')
        .select('*')
        .then(({ data }) => setFlexPasses(data || [])),
      sb
        .from('gift_vouchers')
        .select('id')
        .eq('source', 'app')
        .eq('paid', false)
        .then(({ data }) => setPendingVouchers((data || []).length)),
      sb
        .from('workshop_registrations')
        .select('*')
        .then(({ data }) => setWorkshopRegs(data || [])),
      sb
        .from('workshops')
        .select('*')
        .then(({ data }) => setWorkshops(data || [])),
      sb
        .from('birthday_workshops')
        .select('*')
        .then(({ data }) => setBirthdayWorkshops(data || [])),
      sb
        .from('teacher_pay_adjustments')
        .select('*')
        .then(({ data }) => setPayAdjustments(data || [])),
      sb
        .from('cash_ledger')
        .select('*')
        .then(({ data }) => setCashLedger(data || [])),
    ]);
  }
  useEffect(() => {
    load();
  }, []);
  const MENU = [
    {
      key: 'dashboard',
      icon: '⌂',
      label: 'Dashboard',
      single: 'dashboard',
    },
    {
      key: 'alumnado',
      icon: '◈',
      label: 'Alumnado',
      subtabs: [
        ['groups', 'Clases'],
        ['daily', 'Esta semana'],
        ['students', 'Alumnos'],
        ['stats', 'Estadísticas'],
        ['audit', 'Auditoría'],
      ],
    },
    {
      key: 'economico',
      icon: '€',
      label: 'Económico',
      subtabs: [
        ['payments', 'Pagos'],
        ['expenses', 'Gastos'],
        ['historico', 'Histórico'],
        ['export', 'Exportar'],
      ],
    },
    {
      key: 'profesoras',
      icon: '✎',
      label: 'Profesoras',
      subtabs: [['teacherpay', 'Pago profesoras']],
    },
    {
      key: 'otros',
      icon: '◆',
      label: 'Otros',
      subtabs: [
        ['workshops', 'Talleres'],
        ['cumpleanos', '🎂 Cumpleaños'],
        ['reto', '🎨 El Reto'],
        ['vouchers', 'Bonos'],
        ['tienda', '🧺 Materiales'],
        ['limpieza', 'Limpieza'],
        ['llaves', '🔑 Llaves'],
        ['settings', '⚙️ Configuración'],
      ],
    },
    {
      key: 'condiciones',
      icon: '≡',
      label: 'Condiciones',
      single: 'condiciones',
    },
  ];
  function groupOf(t) {
    return (
      MENU.find((g) => g.single === t || (g.subtabs && g.subtabs.some(([k]) => k === t))) || MENU[0]
    );
  }
  const activeGroup = groupOf(tab);
  function selectGroup(g) {
    if (g.single) {
      setTab(g.single);
      return;
    }
    if (activeGroup.key === g.key) return;
    const remembered = sessionStorage.getItem('canvas_subtab_' + g.key);
    const valid = remembered && g.subtabs.some(([k]) => k === remembered);
    setTab(valid ? remembered : g.subtabs[0][0]);
  }
  function selectSubtab(groupKey, k) {
    setTab(k);
    try {
      sessionStorage.setItem('canvas_subtab_' + groupKey, k);
    } catch (e) {}
  }
  return (
    <div>
      <div className="topbar">
        <Logo size={30} dark />
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <NotificationBell
            profile={profile}
            items={getCEONotifications(
              groups,
              profiles,
              extraEnrollments,
              familyMembers,
              payments,
              pendingVouchers,
            )}
          />
          <button className="btn-ghost" onClick={onLogout}>
            Salir
          </button>
        </div>
      </div>
      <div className="container">
        {activeGroup.subtabs && (
          <div className="subnav">
            {activeGroup.subtabs.map(([k, l]) => (
              <div
                key={k}
                className={'subnav-item' + (tab === k ? ' active' : '')}
                onClick={() => selectSubtab(activeGroup.key, k)}
              >
                {l}
              </div>
            ))}
          </div>
        )}
        {tab === 'dashboard' && (
          <CEODashboard
            groups={groups}
            profiles={profiles}
            payments={payments}
            expenses={expenses}
            extraEnrollments={extraEnrollments}
            familyMembers={familyMembers}
            withdrawals={withdrawals}
            allWithdrawals={allWithdrawals}
            cancelledSessions={cancelledSessions}
            profile={profile}
            recurringExpenses={recurringExpenses}
            rates={rates}
            tiers={tiers}
            flexPasses={flexPasses}
            pendingVouchers={pendingVouchers}
            workshopRegs={workshopRegs}
            workshops={workshops}
            birthdayWorkshops={birthdayWorkshops}
            payAdjustments={payAdjustments}
            cashLedger={cashLedger}
            attendance={attendance}
            overrides={overrides}
            reload={load}
          />
        )}
        {tab === 'groups' && (
          <GroupsView
            groups={groups}
            profiles={profiles}
            extraEnrollments={extraEnrollments}
            familyMembers={familyMembers}
            reload={load}
          />
        )}
        {tab === 'daily' && (
          <WeeklyDetailView
            groups={groups}
            profiles={profiles}
            extraEnrollments={extraEnrollments}
            familyMembers={familyMembers}
          />
        )}
        {tab === 'students' && (
          <StudentsDirectoryView
            groups={groups}
            profiles={profiles}
            extraEnrollments={extraEnrollments}
            familyMembers={familyMembers}
            reload={load}
          />
        )}
        {tab === 'payments' && (
          <PaymentsView
            groups={groups}
            profiles={profiles}
            payments={payments}
            extraEnrollments={extraEnrollments}
            familyMembers={familyMembers}
            reload={load}
          />
        )}
        {tab === 'stats' && (
          <StatsView
            groups={groups}
            profiles={profiles}
            attendance={attendance}
            extraEnrollments={extraEnrollments}
            familyMembers={familyMembers}
          />
        )}
        {tab === 'audit' && (
          <DataAuditView
            groups={groups}
            profiles={profiles}
            extraEnrollments={extraEnrollments}
            familyMembers={familyMembers}
            payments={payments}
            withdrawals={allWithdrawals}
          />
        )}
        {tab === 'teacherpay' && (
          <TeacherPayView
            groups={groups}
            attendance={attendance}
            rates={rates}
            tiers={tiers}
            profiles={profiles}
            extraEnrollments={extraEnrollments}
            familyMembers={familyMembers}
            cancelledSessions={cancelledSessions}
            overrides={overrides}
          />
        )}
        {tab === 'workshops' && <WorkshopsView />}
        {tab === 'cumpleanos' && <BirthdayWorkshopsView />}
        {tab === 'reto' && <ArtChallengeManagerView />}
        {tab === 'vouchers' && <VouchersView />}
        {tab === 'tienda' && <MaterialsShopCEOView />}
        {tab === 'limpieza' && <CleaningView myName="Dirección" isCEO />}
        {tab === 'llaves' && <KeyCodeCard isCEO />}
        {tab === 'settings' && <SettingsView />}
        {tab === 'expenses' && <ExpensesView expenses={expenses} reload={load} />}
        {tab === 'historico' && <HistoricalFinanceView expenses={expenses} payments={payments} />}
        {tab === 'export' && (
          <ExportView payments={payments} expenses={expenses} profiles={profiles} />
        )}
        {tab === 'condiciones' && <HelpGuide role="ceo" />}
        {tab === 'condiciones' && <ConditionsAndPricingView groups={groups} />}
      </div>
      <BottomNav
        items={MENU}
        active={activeGroup.key}
        onSelect={(key) => selectGroup(MENU.find((m) => m.key === key))}
      />
    </div>
  );
}
