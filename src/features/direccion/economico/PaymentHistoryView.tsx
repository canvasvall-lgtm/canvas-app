import { useEffect, useState } from 'react';
import { openReceipt } from '../../../core/data/receipts';
import { sb } from '../../../core/supabase';
import { MN } from '../../../domain/dates';
import { paymentMethodLabel } from '../../../domain/fees';

export function PaymentHistoryView({ student }) {
  const [rows, setRows] = useState(null);
  function load() {
    sb.from('payments')
      .select('*')
      .eq('student_id', student.id)
      .order('year', {
        ascending: false,
      })
      .order('month', {
        ascending: false,
      })
      .then(({ data }) => setRows(data || []));
  }
  useEffect(load, [student.id]);
  async function viewFile(path) {
    await openReceipt(['receipts'], path);
  }
  const paidRows = (rows || []).filter((p) => (p.amount || 0) > 0 || p.status === 'validated');
  return (
    <div>
      <h3
        style={{
          marginTop: 0,
        }}
      >
        📜 Historial de pagos — {student.display_name}
      </h3>
      {rows === null && <div className="loader" />}
      {rows && paidRows.length === 0 && (
        <div className="empty">Todavía no hay ningún pago registrado.</div>
      )}
      {rows &&
        paidRows.map((p) => (
          <div
            key={p.id}
            style={{
              padding: '10px 0',
              borderBottom: '1px solid #EEF2F8',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 6,
              }}
            >
              <span
                style={{
                  fontWeight: 700,
                }}
              >
                {MN[p.month]} {p.year}
              </span>
              <span
                style={{
                  fontWeight: 800,
                  color: 'var(--azul-oscuro)',
                }}
              >
                {p.amount || 0}€
              </span>
              <span className={p.status === 'validated' ? 'badge badge-ok' : 'badge badge-warn'}>
                {p.status === 'validated'
                  ? '✅ Validado'
                  : p.status === 'cash_reported'
                    ? 'Pendiente de validar'
                    : p.status === 'uploaded'
                      ? 'Justif. subido'
                      : p.status === 'whatsapp'
                        ? 'Avisado'
                        : 'Pendiente'}
              </span>
            </div>
            <div
              style={{
                fontSize: 12,
                color: 'var(--gris)',
                marginTop: 2,
              }}
            >
              {paymentMethodLabel(p)}
              {p.reported_by && ` · reportado por ${p.reported_by}`}
              {p.enrollment_fee_included > 0 &&
                ` · incluye ${p.enrollment_fee_included}€ de matrícula`}
              {p.validated_date && ` · validado el ${p.validated_date}`}
              {!p.validated_date && p.upload_date && ` · el ${p.upload_date}`}
            </div>
            {p.file_path && (
              <button
                className="btn-ghost"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                  marginTop: 4,
                }}
                onClick={() => viewFile(p.file_path)}
              >
                Ver justificante
              </button>
            )}
          </div>
        ))}
    </div>
  );
}
