import { useState } from 'react';
import { CM, CY, MN } from '../../../domain/dates';
import { Field } from '../../../shared/Field';

export function ExportView({ payments, expenses, profiles }) {
  const [year, setYear] = useState(CY);
  const [month, setMonth] = useState(CM);
  const [msg, setMsg] = useState('');
  function csvEscape(val) {
    const s = String(val ?? '');
    if (s.includes(';') || s.includes('"') || s.includes('\n')) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }
  function download(filename, rows) {
    const csv = rows.map((row) => row.map(csvEscape).join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  function exportMonth() {
    const incomeRows = payments.filter(
      (p) => p.status === 'validated' && p.year === year && p.month === month,
    );
    const expenseRows = expenses.filter((e) => e.year === year && e.month === month);
    if (incomeRows.length === 0 && expenseRows.length === 0) {
      setMsg('No hay ingresos ni gastos validados para ese mes.');
      return;
    }
    const rows = [['Tipo', 'Fecha', 'Concepto', 'Categoría', 'Importe']];
    incomeRows.forEach((p) => {
      const s = profiles.find((pr) => pr.id === p.student_id);
      rows.push([
        'Ingreso',
        `${MN[p.month]} ${p.year}`,
        `Cuota — ${s?.display_name || 'Alumno/a'}`,
        'Clases',
        (p.amount || 0).toFixed(2).replace('.', ','),
      ]);
    });
    expenseRows.forEach((e) => {
      rows.push([
        'Gasto',
        `${MN[e.month]} ${e.year}`,
        e.concept,
        e.category || 'Otros',
        (-Math.abs(e.amount || 0)).toFixed(2).replace('.', ','),
      ]);
    });
    const totalIncome = incomeRows.reduce((s, p) => s + (p.amount || 0), 0);
    const totalExpense = expenseRows.reduce((s, e) => s + (e.amount || 0), 0);
    rows.push(['', '', '', 'Total ingresos', totalIncome.toFixed(2).replace('.', ',')]);
    rows.push(['', '', '', 'Total gastos', totalExpense.toFixed(2).replace('.', ',')]);
    rows.push(['', '', '', 'Balance', (totalIncome - totalExpense).toFixed(2).replace('.', ',')]);
    download(`CANVAS_${year}_${String(month).padStart(2, '0')}.csv`, rows);
    setMsg(`✅ Descargado — ${incomeRows.length} ingresos y ${expenseRows.length} gastos.`);
  }
  return (
    <div className="card">
      <h3
        style={{
          marginTop: 0,
        }}
      >
        📤 Exportar para tu gestoría
      </h3>
      <p
        style={{
          fontSize: 13,
          color: 'var(--gris)',
          marginTop: -6,
        }}
      >
        Genera un CSV con todos los ingresos validados y gastos de un mes, listo para pasarle a ABAQ
        — sin tener que picar los datos a mano.
      </p>
      <div
        className="row"
        style={{
          alignItems: 'flex-end',
        }}
      >
        <div className="col">
          <Field label="Mes">
            <select value={month} onChange={(e) => setMonth(parseInt(e.target.value))}>
              {MN.slice(1).map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="col">
          <Field label="Año">
            <select value={year} onChange={(e) => setYear(parseInt(e.target.value))}>
              {[CY - 1, CY, CY + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
      {msg && (
        <p
          style={{
            fontSize: 13,
          }}
        >
          {msg}
        </p>
      )}
      <button
        className="btn-primary"
        onClick={exportMonth}
        style={{
          marginTop: 8,
        }}
      >
        Descargar CSV de {MN[month]} {year}
      </button>
    </div>
  );
}
