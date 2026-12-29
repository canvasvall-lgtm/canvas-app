import { useEffect, useState } from 'react';
import { sb } from '../../../core/supabase';
import { CM, CY, MN } from '../../../domain/dates';
import { HIST_CATEGORY_LABELS } from '../../../domain/finance';
import { Field } from '../../../shared/Field';

export function HistoricalFinanceView({ expenses, payments }) {
  const [history, setHistory] = useState([]);
  const [compareMonth, setCompareMonth] = useState(CM);
  useEffect(() => {
    sb.from('historical_finance')
      .select('*')
      .order('year')
      .order('month')
      .then(({ data }) => setHistory(data || []));
  }, []);
  const years = [...new Set(history.map((h) => h.year))].sort();
  const annualTotals = years.map((y) => {
    const rows = history.filter((h) => h.year === y);
    return {
      year: y,
      ingresos: Math.round(rows.reduce((s, r) => s + (r.total_ingresos || 0), 0) * 100) / 100,
      gastos: Math.round(rows.reduce((s, r) => s + (r.total_gastos || 0), 0) * 100) / 100,
      balance: Math.round(rows.reduce((s, r) => s + (r.balance || 0), 0) * 100) / 100,
    };
  });
  const categoryComparison = Object.entries(HIST_CATEGORY_LABELS)
    .map(([key, label]) => {
      const byYear = years
        .map((y) => {
          const row = history.find((h) => h.year === y && h.month === compareMonth);
          return {
            year: y,
            value: row ? row[key] : null,
          };
        })
        .filter((v) => v.value != null);
      if (byYear.length === 0) return null;
      const latest = byYear[byYear.length - 1];
      const prior = byYear.slice(0, -1);
      const priorAvg =
        prior.length > 0 ? prior.reduce((s, v) => s + v.value, 0) / prior.length : null;
      let alert = null;
      if (priorAvg != null && priorAvg > 0) {
        const diffPct = ((latest.value - priorAvg) / priorAvg) * 100;
        if (diffPct >= 25)
          alert = {
            type: 'up',
            pct: Math.round(diffPct),
          };
        else if (diffPct <= -25)
          alert = {
            type: 'down',
            pct: Math.round(diffPct),
          };
      }
      return {
        label,
        byYear,
        latest,
        priorAvg,
        alert,
      };
    })
    .filter(Boolean);
  const alerts = categoryComparison.filter((c) => c.alert);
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
          Resumen por año (tu histórico importado)
        </h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Año</th>
                <th>Ingresos</th>
                <th>Gastos</th>
                <th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {annualTotals.map((a) => (
                <tr key={a.year}>
                  <td>{a.year}</td>
                  <td
                    style={{
                      color: 'var(--verde)',
                    }}
                  >
                    {a.ingresos}€
                  </td>
                  <td
                    style={{
                      color: 'var(--rojo)',
                    }}
                  >
                    {a.gastos}€
                  </td>
                  <td
                    style={{
                      fontWeight: 700,
                      color: a.balance >= 0 ? 'var(--verde)' : 'var(--rojo)',
                    }}
                  >
                    {a.balance}€
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p
          style={{
            fontSize: 11,
            color: 'var(--gris)',
            marginTop: 8,
          }}
        >
          {CY} está incompleto en tu histórico a partir de cuando empezaste a llevarlo en la app —
          compleméntalo con el dashboard para el curso actual.
        </p>
      </div>
      <div className="card">
        <h3
          style={{
            marginTop: 0,
          }}
        >
          Comparativa por concepto, mes a mes entre años
        </h3>
        <Field label="Mes a comparar">
          <select value={compareMonth} onChange={(e) => setCompareMonth(parseInt(e.target.value))}>
            {MN.slice(1).map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </Field>
        {alerts.length > 0 && (
          <div
            style={{
              background: '#FFF3D6',
              border: '2px solid var(--mostaza)',
              borderRadius: 10,
              padding: 12,
              marginBottom: 14,
            }}
          >
            <b>⚠️ Avisos para {MN[compareMonth]}:</b>
            {alerts.map((a, i) => (
              <div
                key={i}
                style={{
                  fontSize: 13,
                  marginTop: 4,
                }}
              >
                {a.alert.type === 'up' ? '🔺' : '🔻'} <b>{a.label}</b>: {a.latest.value}€ en{' '}
                {a.latest.year}, un {Math.abs(a.alert.pct)}%{' '}
                {a.alert.type === 'up' ? 'más alto' : 'más bajo'} que la media de años anteriores (
                {Math.round(a.priorAvg * 100) / 100}€)
              </div>
            ))}
          </div>
        )}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Concepto</th>
                {years.map((y) => (
                  <th key={y}>{y}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categoryComparison.map((c, i) => (
                <tr key={i}>
                  <td>
                    {c.label} {c.alert && (c.alert.type === 'up' ? '🔺' : '🔻')}
                  </td>
                  {years.map((y) => {
                    const v = c.byYear.find((b) => b.year === y);
                    return <td key={y}>{v ? v.value + '€' : '—'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {categoryComparison.length === 0 && (
          <div className="empty">No hay datos de ese mes en tu histórico.</div>
        )}
      </div>
    </div>
  );
}
