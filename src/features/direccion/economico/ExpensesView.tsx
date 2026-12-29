import { useState } from 'react';
import { sbDeleteChecked, sbUpdateChecked } from '../../../core/data/queries';
import { sb } from '../../../core/supabase';
import { CM, CY, MN } from '../../../domain/dates';
import { EXPENSE_CATEGORIES } from '../../../domain/finance';
import { Field } from '../../../shared/Field';
import { RecurringExpensesManager } from './RecurringExpensesManager';

export function ExpensesView({ expenses, reload }) {
  const [addingExpense, setAddingExpense] = useState(false);
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Otros');
  const [expYear, setExpYear] = useState(CY);
  const [expMonth, setExpMonth] = useState(CM);
  const [viewYear, setViewYear] = useState(CY);
  const [viewMonth, setViewMonth] = useState(CM);
  const [editing, setEditing] = useState(null);
  async function add() {
    if (!concept || !amount) return;
    if (addingExpense) return;
    setAddingExpense(true);
    const { error } = await sb.from('expenses').insert({
      concept,
      amount: parseFloat(amount),
      month: expMonth,
      year: expYear,
      category,
    });
    setAddingExpense(false);
    if (error) {
      alert('No se ha podido añadir: ' + error.message);
      return;
    }
    setConcept('');
    setAmount('');
    reload();
  }
  async function saveEdit() {
    if (!editing.concept || !editing.amount) return;
    if (
      !(await sbUpdateChecked(
        sb
          .from('expenses')
          .update({
            concept: editing.concept,
            amount: parseFloat(editing.amount),
            month: editing.month,
            year: editing.year,
            category: editing.category,
          })
          .eq('id', editing.id),
        'guardar el gasto',
      ))
    )
      return;
    setEditing(null);
    reload();
  }
  async function remove(id) {
    if (!window.confirm('¿Borrar este gasto?')) return;
    const { error } = await sbDeleteChecked(sb.from('expenses').delete().eq('id', id));
    if (error) {
      alert('No se ha podido borrar: ' + error.message);
      return;
    }
    reload();
  }
  const monthExpenses = expenses.filter((e) => e.year === viewYear && e.month === viewMonth);
  const monthTotal = monthExpenses.reduce((s, e) => s + e.amount, 0);
  return (
    <div>
      <RecurringExpensesManager onChanged={reload} />
      <div
        className="card"
        style={{
          marginBottom: 14,
        }}
      >
        <h4
          style={{
            marginTop: 0,
          }}
        >
          Nuevo gasto
        </h4>
        <div
          className="row"
          style={{
            marginBottom: 8,
          }}
        >
          <div className="col">
            <input
              placeholder="Concepto"
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
            />
          </div>
          <div className="col">
            <input
              placeholder="Importe €"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        </div>
        <div
          className="row"
          style={{
            marginBottom: 8,
            alignItems: 'flex-end',
          }}
        >
          <div className="col">
            <Field label="Categoría">
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="col">
            <Field label="Mes al que corresponde">
              <select value={expMonth} onChange={(e) => setExpMonth(parseInt(e.target.value))}>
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
              <select value={expYear} onChange={(e) => setExpYear(parseInt(e.target.value))}>
                {[CY - 1, CY, CY + 1].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
        <button className="btn-primary" disabled={addingExpense} onClick={add}>
          {addingExpense ? 'Añadiendo…' : 'Añadir'}
        </button>
      </div>
      <div
        className="row"
        style={{
          marginBottom: 10,
          alignItems: 'flex-end',
        }}
      >
        <div className="col">
          <Field label="Ver gastos de">
            <select value={viewMonth} onChange={(e) => setViewMonth(parseInt(e.target.value))}>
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
            <select value={viewYear} onChange={(e) => setViewYear(parseInt(e.target.value))}>
              {[CY - 1, CY, CY + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Concepto</th>
              <th>Categoría</th>
              <th>Importe</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {monthExpenses.map((e) => (
              <tr key={e.id}>
                <td>{e.concept}</td>
                <td>{e.category || '—'}</td>
                <td>{e.amount}€</td>
                <td
                  className="row"
                  style={{
                    gap: 4,
                  }}
                >
                  <button
                    className="btn-ghost"
                    style={{
                      padding: '3px 8px',
                      fontSize: 11,
                    }}
                    onClick={() =>
                      setEditing({
                        id: e.id,
                        concept: e.concept,
                        amount: e.amount,
                        month: e.month,
                        year: e.year,
                        category: e.category || 'Otros',
                      })
                    }
                  >
                    Editar
                  </button>
                  <button
                    className="btn-ghost"
                    style={{
                      padding: '3px 8px',
                      fontSize: 11,
                    }}
                    onClick={() => remove(e.id)}
                  >
                    Borrar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {monthExpenses.length === 0 && (
        <div className="empty">
          Sin gastos registrados en {MN[viewMonth]} {viewYear}.
        </div>
      )}
      {monthExpenses.length > 0 && (
        <p
          style={{
            fontWeight: 700,
            marginTop: 8,
          }}
        >
          Total: {monthTotal}€
        </p>
      )}
      {editing && (
        <div className="modal-bg" onClick={() => setEditing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3
              style={{
                marginTop: 0,
              }}
            >
              Editar gasto
            </h3>
            <Field label="Concepto">
              <input
                value={editing.concept}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    concept: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Categoría">
              <select
                value={editing.category}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    category: e.target.value,
                  })
                }
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Importe (€)">
              <input
                type="number"
                value={editing.amount}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    amount: e.target.value,
                  })
                }
              />
            </Field>
            <div className="row">
              <div className="col">
                <Field label="Mes">
                  <select
                    value={editing.month}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        month: parseInt(e.target.value),
                      })
                    }
                  >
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
                  <select
                    value={editing.year}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        year: parseInt(e.target.value),
                      })
                    }
                  >
                    {[CY - 1, CY, CY + 1].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </div>
            <div className="row">
              <button className="btn-ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={saveEdit}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
