import * as React from 'react';
import { useState } from 'react';
import { openReceipt } from '../../../core/data/receipts';
import { DNF, MN } from '../../../domain/dates';
import {
  computeDueMonth,
  computePlanTotal,
  computeTotalFee,
  groupFeeIn,
  olderPendingMonths,
  ownFeeOf,
  studentFeeOverride,
} from '../../../domain/fees';
import { classColor } from '../../../domain/groups';
import { PaymentProgressCalendar } from '../../alumno/PaymentProgressCalendar';

export function PaymentsOverviewByGroup({
  groups,
  profiles,
  extraEnrollments,
  familyMembers,
  payments,
  onValidate,
  onMarkManual,
}) {
  function groupHasStarted(group, asOfYear, asOfMonth) {
    if (!group || !group.start_date) return true;
    const startKey =
      parseInt(group.start_date.slice(0, 4)) * 12 + parseInt(group.start_date.slice(5, 7));
    return startKey <= asOfYear * 12 + asOfMonth;
  }
  function extraFeeFor(studentId, asOfYear, asOfMonth) {
    const stu = (profiles || []).find((x) => x.id === studentId);
    const mon = !stu || (stu.payment_type || 'monthly') === 'monthly';
    const af = (fee, gid) => (mon ? groupFeeIn(fee, gid, asOfYear, asOfMonth) : fee || 0);
    const extraClasses = (extraEnrollments || [])
      .filter((e) => e.student_id === studentId)
      .map((e) => groups.find((g) => g.id === e.group_id))
      .filter((g) => groupHasStarted(g, asOfYear, asOfMonth))
      .reduce((s, g) => s + af(g.fee, g.id), 0);
    const familyFees = (familyMembers || [])
      .filter((f) => f.parent_id === studentId)
      .filter((f) =>
        groupHasStarted(
          groups.find((g) => g.id === f.group_id),
          asOfYear,
          asOfMonth,
        ),
      )
      .reduce((s, f) => s + af(f.fee, f.group_id), 0);
    return extraClasses + familyFees;
  }
  const pendingBatches = {};
  payments
    .filter((p) => p.status === 'uploaded')
    .forEach((p) => {
      const key = p.student_id + '::' + (p.file_path || p.year + '-' + p.month);
      if (!pendingBatches[key])
        pendingBatches[key] = {
          student_id: p.student_id,
          months: [],
        };
      pendingBatches[key].months.push(p);
    });
  const pendingValidation = Object.values(pendingBatches);
  const whatsappBatches = {};
  payments
    .filter((p) => p.status === 'whatsapp')
    .forEach((p) => {
      const key = p.student_id + '::' + (p.year + '-' + p.month);
      if (!whatsappBatches[key])
        whatsappBatches[key] = {
          student_id: p.student_id,
          months: [],
        };
      whatsappBatches[key].months.push(p);
    });
  const whatsappPending = Object.values(whatsappBatches);
  const [showWhatsappList, setShowWhatsappList] = useState(false);
  const cashBatches = {};
  payments
    .filter((p) => p.status === 'cash_reported')
    .forEach((p) => {
      const key = p.student_id + '::' + (p.year + '-' + p.month);
      if (!cashBatches[key])
        cashBatches[key] = {
          student_id: p.student_id,
          months: [],
          reportedBy: p.reported_by,
        };
      cashBatches[key].months.push(p);
    });
  const cashPending = Object.values(cashBatches);
  const [showCashList, setShowCashList] = useState(false);
  const [showPendingList, setShowPendingList] = useState(false);
  const [loadingIds, setLoadingIds] = useState({});
  async function handleValidate(id, filePath) {
    setLoadingIds((prev) => ({
      ...prev,
      [id]: true,
    }));
    try {
      await onValidate(id, filePath);
    } finally {
      setLoadingIds((prev) => ({
        ...prev,
        [id]: false,
      }));
    }
  }
  async function handleMarkManual(p) {
    setLoadingIds((prev) => ({
      ...prev,
      [p.id]: true,
    }));
    try {
      await onMarkManual(p);
    } finally {
      setLoadingIds((prev) => ({
        ...prev,
        [p.id]: false,
      }));
    }
  }
  const [sortMode, setSortMode] = useState('group');
  const [dayFilter, setDayFilter] = useState(null); // null = todos los días
  const [searchQuery, setSearchQuery] = useState('');
  const searching = searchQuery.trim().length > 0;
  const sortedGroups = [...groups].sort(
    (a, b) => a.day - b.day || a.time_start.localeCompare(b.time_start),
  );
  const flexStudents = profiles.filter(
    (p) => p.role === 'student' && !p.group_id && p.enrollment_mode === 'flex',
  );
  async function view(path) {
    await openReceipt(['receipts'], path);
  }
  function familyNamesFor(studentId) {
    return (familyMembers || [])
      .filter((f) => f.parent_id === studentId)
      .map((f) => f.display_name);
  }
  function rowFor(name, p, paymentsOf, sectionGroup) {
    if (!p)
      return (
        <div
          key={name}
          style={{
            padding: '8px 0',
            borderBottom: '1px solid #EEF2F8',
            fontSize: 13,
            color: 'var(--gris)',
          }}
        >
          {name} — sin cuenta en la app
        </div>
      );
    const due = computeDueMonth(p, paymentsOf);
    const family = familyNamesFor(p.id);
    if (!due) {
      return (
        <div
          key={name}
          style={{
            padding: '8px 0',
            borderBottom: '1px solid #EEF2F8',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span
              style={{
                fontSize: 13,
                fontWeight: 600,
                minWidth: 150,
              }}
            >
              {name}
              {family.length > 0 && (
                <span
                  style={{
                    fontWeight: 400,
                    color: 'var(--gris)',
                  }}
                >
                  {' '}
                  (+ {family.join(', ')})
                </span>
              )}
            </span>
            <span className="badge badge-ok">✅ Curso completo pagado</span>
          </div>
          <PaymentProgressCalendar
            payments={paymentsOf}
            enrollStartYear={p.enrollment_start_year}
            enrollStartMonth={p.enrollment_start_month}
          />
        </div>
      );
    }
    if (sectionGroup && !groupHasStarted(sectionGroup, due.year, due.month)) {
      return (
        <div
          key={name}
          style={{
            padding: '8px 0',
            borderBottom: '1px solid #EEF2F8',
            fontSize: 13,
            color: 'var(--gris)',
          }}
        >
          {name} — esta clase empieza el {sectionGroup.start_date}, todavía no le toca pagar nada
          por ella (verás su cuota combinada en su otra clase activa).
        </div>
      );
    }
    const extraFee = extraFeeFor(p.id, due.year, due.month);
    const planType = p.payment_type || 'monthly';
    const monFee = planType === 'monthly';
    const ownFee = monFee ? groupFeeIn(ownFeeOf(p), p.group_id, due.year, due.month) : ownFeeOf(p);
    const ovrFee = monFee ? studentFeeOverride(p.id, due.year, due.month) : null;
    const monthlyFee =
      ovrFee != null ? ovrFee : computeTotalFee(extraFee ? [ownFee, extraFee] : [ownFee]);
    const pendingEnrollmentFee =
      p.enrollment_fee > 0 && !p.enrollment_fee_paid ? p.enrollment_fee : 0;
    const amountDue =
      (planType === 'monthly'
        ? monthlyFee
        : computePlanTotal(monthlyFee, planType, due.year, due.month)) + pendingEnrollmentFee;
    const planLabel = {
      monthly: 'Mensual',
      quarterly: 'Trimestral',
      annual: 'Curso completo',
    }[planType];
    const duePayment = paymentsOf.find((pp) => pp.year === due.year && pp.month === due.month);
    const isPaid = duePayment?.status === 'validated';
    const isUploaded = duePayment?.status === 'uploaded';
    const isWhatsapp = duePayment?.status === 'whatsapp';
    const isCashReported = duePayment?.status === 'cash_reported';
    return (
      <div
        key={name}
        style={{
          padding: '8px 0',
          borderBottom: '1px solid #EEF2F8',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              fontSize: 13,
              fontWeight: 600,
              minWidth: 150,
            }}
          >
            {name}
            {family.length > 0 && (
              <span
                style={{
                  fontWeight: 400,
                  color: 'var(--gris)',
                }}
              >
                {' '}
                (+ {family.join(', ')})
              </span>
            )}
          </span>
          <span
            style={{
              fontSize: 12,
              color: 'var(--gris)',
            }}
          >
            {planLabel}
          </span>
          <span
            style={{
              fontSize: 15,
              fontWeight: 800,
              color: 'var(--azul-oscuro)',
            }}
          >
            {amountDue}€ ({MN[due.month].slice(0, 3)})
            {pendingEnrollmentFee > 0 && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 400,
                  color: 'var(--mostaza)',
                }}
              >
                {' '}
                incl. {pendingEnrollmentFee}€ matrícula
              </span>
            )}
          </span>
          {isPaid ? (
            <span className="badge badge-ok">Pagado ({MN[due.month].slice(0, 3)})</span>
          ) : isUploaded ? (
            <span className="badge badge-warn">Justif. subido</span>
          ) : isWhatsapp ? (
            <span className="badge badge-warn">📱 Avisado WhatsApp</span>
          ) : isCashReported ? (
            <span className="badge badge-warn">💶 Efectivo — {duePayment.reported_by}</span>
          ) : (
            <span className="badge badge-bad">Pendiente ({MN[due.month].slice(0, 3)})</span>
          )}
          {olderPendingMonths(p, paymentsOf, due).length > 0 && (
            <span className="badge badge-bad">
              Antes:{' '}
              {olderPendingMonths(p, paymentsOf, due)
                .map((m) => MN[m.month].slice(0, 3))
                .join(', ')}
            </span>
          )}
          <div
            className="row"
            style={{
              gap: 6,
            }}
          >
            {duePayment?.file_path && (
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                }}
                onClick={() => view(duePayment.file_path)}
              >
                Ver justif.
              </button>
            )}
            {isUploaded && (
              <button
                className="btn-secondary"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                  opacity: loadingIds[p.id] ? 0.6 : 1,
                }}
                disabled={!!loadingIds[p.id]}
                onClick={() => handleValidate(p.id, duePayment.file_path)}
              >
                {loadingIds[p.id] ? 'Validando…' : 'Validar'}
              </button>
            )}
            {!isPaid && (
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                  opacity: loadingIds[p.id] ? 0.6 : 1,
                }}
                disabled={!!loadingIds[p.id]}
                onClick={() => handleMarkManual(p)}
              >
                {loadingIds[p.id] ? 'Guardando…' : 'Marcar pagado'}
              </button>
            )}
          </div>
        </div>
        <PaymentProgressCalendar
          payments={paymentsOf}
          enrollStartYear={p.enrollment_start_year}
          enrollStartMonth={p.enrollment_start_month}
        />
      </div>
    );
  }
  function familyInfoRow(fm, parent) {
    return (
      <div
        key={'fam-' + fm.id}
        style={{
          padding: '6px 0',
          borderBottom: '1px solid #EEF2F8',
          fontSize: 12,
          color: 'var(--gris)',
        }}
      >
        {fm.display_name} — incluida en el pago de {parent?.display_name || 'su familiar titular'} (
        {fm.fee}€/mes)
      </div>
    );
  }
  const allRows = [];
  const orphanSeen = new Set();
  flexStudents.forEach((p) =>
    allRows.push({
      name: p.display_name,
      p,
      group: '🔄 Suscripción flexible',
    }),
  );
  sortedGroups.forEach((g) => {
    const direct = profiles.filter((p) => p.role === 'student' && p.group_id === g.id);
    const directIds = new Set(direct.map((p) => p.id));
    const seenExtra = new Set();
    const viaExtra = (extraEnrollments || [])
      .filter((e) => e.group_id === g.id)
      .map((e) => profiles.find((p) => p.id === e.student_id))
      .filter(Boolean)
      .filter((p) => !directIds.has(p.id))
      .filter((p) => (seenExtra.has(p.id) ? false : (seenExtra.add(p.id), true)));
    const groupLabel = `${DNF[g.day - 1]} ${g.time_start}-${g.time_end} · ${g.name}`;
    [...direct, ...viaExtra].forEach((p) =>
      allRows.push({
        name: p.display_name,
        p,
        group: groupLabel,
      }),
    );
    // Titulares sin clase propia que pagan por un familiar de esta clase: también necesitan su fila de pago
    (familyMembers || [])
      .filter((f) => f.group_id === g.id)
      .forEach((f) => {
        const parent = profiles.find((pp) => pp.id === f.parent_id);
        if (
          !parent ||
          parent.role !== 'student' ||
          parent.group_id ||
          parent.enrollment_mode === 'flex'
        )
          return;
        if ((extraEnrollments || []).some((e) => e.student_id === parent.id)) return;
        if (orphanSeen.has(parent.id)) return;
        orphanSeen.add(parent.id);
        allRows.push({
          name: parent.display_name,
          p: parent,
          group: groupLabel,
        });
      });
  });
  return (
    <div
      style={{
        marginBottom: 20,
      }}
    >
      {pendingValidation.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: 14,
            borderLeft: '4px solid var(--mostaza)',
            background: '#FFF3D6',
            cursor: 'pointer',
          }}
          onClick={() => setShowPendingList((s) => !s)}
        >
          🔔{' '}
          <b>
            {pendingValidation.length} justificante{pendingValidation.length !== 1 ? 's' : ''}{' '}
            pendiente{pendingValidation.length !== 1 ? 's' : ''} de validar
          </b>{' '}
          — toca aquí para {showPendingList ? 'ocultar' : 'ver'} de quién son.
          {showPendingList && (
            <div
              style={{
                marginTop: 8,
                fontSize: 13,
              }}
            >
              {pendingValidation.map((batch: any, i) => {
                const s = profiles.find((pp) => pp.id === batch.student_id);
                return (
                  <div
                    key={i}
                    style={{
                      padding: '4px 0',
                    }}
                  >
                    • {s?.display_name || 'Alumno/a desconocido'} ({batch.months.length} mes
                    {batch.months.length !== 1 ? 'es' : ''})
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {whatsappPending.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: 14,
            borderLeft: '4px solid #25D366',
            background: '#E7F9EF',
            cursor: 'pointer',
          }}
          onClick={() => setShowWhatsappList((s) => !s)}
        >
          📱{' '}
          <b>
            {whatsappPending.length} aviso{whatsappPending.length !== 1 ? 's' : ''} por WhatsApp
            pendiente{whatsappPending.length !== 1 ? 's' : ''} de validar
          </b>{' '}
          — revisa el chat y valida aquí. Toca para {showWhatsappList ? 'ocultar' : 'ver'} de quién
          son.
          {showWhatsappList && (
            <div
              style={{
                marginTop: 8,
                fontSize: 13,
              }}
            >
              {whatsappPending.map((batch: any, i) => {
                const s = profiles.find((pp) => pp.id === batch.student_id);
                return (
                  <div
                    key={i}
                    style={{
                      padding: '4px 0',
                    }}
                  >
                    • {s?.display_name || 'Alumno/a desconocido'} ({batch.months.length} mes
                    {batch.months.length !== 1 ? 'es' : ''})
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {cashPending.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: 14,
            borderLeft: '4px solid var(--azul-oscuro)',
            background: '#E8F0FA',
            cursor: 'pointer',
          }}
          onClick={() => setShowCashList((s) => !s)}
        >
          💶{' '}
          <b>
            {cashPending.length} pago{cashPending.length !== 1 ? 's' : ''} en efectivo reportado
            {cashPending.length !== 1 ? 's' : ''} por profesoras, pendiente
            {cashPending.length !== 1 ? 's' : ''} de validar
          </b>{' '}
          — total esperado en caja:{' '}
          <b>
            {(cashPending as any[]).reduce(
              (s: any, b: any) => s + b.months.reduce((s2, m) => s2 + (m.amount || 0), 0),
              0,
            )}
            €
          </b>
          . Toca para {showCashList ? 'ocultar' : 'ver'} el detalle.
          {showCashList && (
            <div
              style={{
                marginTop: 8,
                fontSize: 13,
              }}
            >
              {cashPending.map((batch: any, i) => {
                const s = profiles.find((pp) => pp.id === batch.student_id);
                const total = batch.months.reduce((s2, m) => s2 + (m.amount || 0), 0);
                return (
                  <div
                    key={i}
                    style={{
                      padding: '4px 0',
                    }}
                  >
                    • {s?.display_name || 'Alumno/a desconocido'} — {total}€, reportado por{' '}
                    {batch.reportedBy || '—'}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 10,
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div
          style={{
            display: 'flex',
            gap: 10,
            fontSize: 12,
          }}
        >
          <span>
            <span
              style={{
                display: 'inline-block',
                width: 14,
                height: 14,
                background: 'var(--verde)',
                borderRadius: 4,
                marginRight: 4,
                verticalAlign: 'middle',
              }}
            />
            Pagado
          </span>
          <span>
            <span
              style={{
                display: 'inline-block',
                width: 14,
                height: 14,
                background: 'var(--rojo)',
                borderRadius: 4,
                marginRight: 4,
                verticalAlign: 'middle',
              }}
            />
            Falta
          </span>
          <span>
            <span
              style={{
                display: 'inline-block',
                width: 14,
                height: 14,
                background: 'var(--mostaza)',
                borderRadius: 4,
                marginRight: 4,
                verticalAlign: 'middle',
              }}
            />
            Mes futuro
          </span>
        </div>
        <div
          className="row"
          style={{
            gap: 6,
          }}
        >
          <button
            className={sortMode === 'group' ? 'btn-secondary' : 'btn-ghost'}
            style={{
              padding: '4px 10px',
              fontSize: 12,
            }}
            onClick={() => setSortMode('group')}
          >
            Por clase
          </button>
          <button
            className={sortMode === 'az' ? 'btn-secondary' : 'btn-ghost'}
            style={{
              padding: '4px 10px',
              fontSize: 12,
            }}
            onClick={() => setSortMode('az')}
          >
            A-Z
          </button>
        </div>
      </div>
      <input
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="🔎 Buscar alumno por nombre…"
        style={{
          width: '100%',
          padding: '10px 12px',
          borderRadius: 10,
          border: '1px solid #D5DEE8',
          fontSize: 14,
          margin: '10px 0',
          boxSizing: 'border-box',
        }}
      />
      {!searching && sortMode === 'group' && (
        <div className="subnav">
          <div
            className={'subnav-item' + (dayFilter === null ? ' active' : '')}
            onClick={() => setDayFilter(null)}
          >
            Todos
          </div>
          {DNF.map((dn, i) => (
            <div
              key={i}
              className={'subnav-item' + (dayFilter === i + 1 ? ' active' : '')}
              onClick={() => setDayFilter(i + 1)}
            >
              {dn}
            </div>
          ))}
        </div>
      )}
      {searching || sortMode === 'az' ? (
        <div className="card">
          {allRows
            .filter((r) => r.name.toLowerCase().includes(searchQuery.trim().toLowerCase()))
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((r) =>
              rowFor(
                r.name,
                r.p,
                payments.filter((pp) => pp.student_id === r.p?.id),
                null,
              ),
            )}
        </div>
      ) : (
        <React.Fragment>
          {dayFilter === null && flexStudents.length > 0 && (
            <div
              className="card"
              style={{
                marginBottom: 10,
                borderLeft: '4px solid var(--verde)',
              }}
            >
              <div
                style={{
                  fontWeight: 800,
                  color: 'var(--azul-oscuro)',
                  marginBottom: 4,
                  fontSize: 13,
                }}
              >
                🔄 Suscripción flexible
              </div>
              {flexStudents.map((p) =>
                rowFor(
                  p.display_name,
                  p,
                  payments.filter((pp) => pp.student_id === p.id),
                  null,
                ),
              )}
            </div>
          )}
          {sortedGroups
            .filter((g) => dayFilter === null || g.day === dayFilter)
            .map((g) => {
              const direct = profiles.filter((p) => p.role === 'student' && p.group_id === g.id);
              const directIds = new Set(direct.map((p) => p.id));
              const seenExtra2 = new Set();
              const viaExtra = (extraEnrollments || [])
                .filter((e) => e.group_id === g.id)
                .map((e) => profiles.find((p) => p.id === e.student_id))
                .filter(Boolean)
                .filter((p) => !directIds.has(p.id))
                .filter((p) => (seenExtra2.has(p.id) ? false : (seenExtra2.add(p.id), true)));
              const viaFamily = (familyMembers || []).filter((f) => f.group_id === g.id);
              const accountStudents = [...direct, ...viaExtra];
              if (accountStudents.length === 0 && viaFamily.length === 0) return null;
              return (
                <div
                  key={g.id}
                  className="card"
                  style={{
                    marginBottom: 10,
                    borderLeft: `4px solid ${classColor(g.name)}`,
                  }}
                >
                  <div
                    style={{
                      fontWeight: 800,
                      color: 'var(--azul-oscuro)',
                      marginBottom: 4,
                      fontSize: 13,
                    }}
                  >
                    {DNF[g.day - 1]} {g.time_start}-{g.time_end} · {g.name}
                  </div>
                  {direct.map((p) =>
                    rowFor(
                      p.display_name,
                      p,
                      payments.filter((pp) => pp.student_id === p.id),
                      null,
                    ),
                  )}
                  {viaExtra.map((p) =>
                    rowFor(
                      p.display_name,
                      p,
                      payments.filter((pp) => pp.student_id === p.id),
                      g,
                    ),
                  )}
                  {(() => {
                    // Titular sin clase propia que paga por un familiar de esta clase: su fila de pago cuelga de aquí
                    const shownPayers = new Set();
                    return viaFamily.map((fm) => {
                      const parent = profiles.find((p) => p.id === fm.parent_id);
                      const isOrphanPayer =
                        parent &&
                        parent.role === 'student' &&
                        !parent.group_id &&
                        parent.enrollment_mode !== 'flex' &&
                        !(extraEnrollments || []).some((e) => e.student_id === parent.id);
                      if (isOrphanPayer && !shownPayers.has(parent.id)) {
                        shownPayers.add(parent.id);
                        const covered = viaFamily
                          .filter((x) => x.parent_id === parent.id)
                          .map((x) => x.display_name)
                          .join(', ');
                        return rowFor(
                          covered + ' (paga ' + parent.display_name + ')',
                          parent,
                          payments.filter((pp) => pp.student_id === parent.id),
                          null,
                        );
                      }
                      return familyInfoRow(fm, parent);
                    });
                  })()}
                </div>
              );
            })}
        </React.Fragment>
      )}
    </div>
  );
}
