import * as React from 'react';
import { useState } from 'react';
import { MN } from '../../../domain/dates';
import {
  FIN_DETAIL_EXP,
  FIN_DETAIL_INC,
  FIN_EXP_SEGS,
  FIN_INC_SEGS,
  FIN_METHODS,
  FIN_MOSTAZA,
  FIN_NARANJA,
  finFmt,
  finHatch,
} from '../../../domain/finance';

export function IncomeExpenseChart({ rows, currentKey }) {
  const h = React.createElement;
  const [selKey, setSelKey] = useState(currentKey);
  const [showTable, setShowTable] = useState(false);
  const BAR_H = 190;
  const max = Math.max(
    1,
    ...rows.map((r) => Math.max(r.incomeConf + r.incomePrev, r.expenseConf + r.expensePrev)),
  );
  function bar(r, side) {
    const segs = side === 'inc' ? FIN_INC_SEGS : FIN_EXP_SEGS;
    const conf = side === 'inc' ? r.inc : r.exp,
      prev = side === 'inc' ? r.incP : r.expP;
    const total = side === 'inc' ? r.incomeConf + r.incomePrev : r.expenseConf + r.expensePrev;
    const parts = [];
    segs.forEach((sg) => {
      const c = Math.max(0, sg.get(conf)),
        p = Math.max(0, sg.get(prev));
      if (c > 0)
        parts.push(
          h('div', {
            key: sg.k + 'c',
            title: sg.label + ' (confirmado): ' + finFmt(c),
            style: { height: (c / max) * BAR_H, background: sg.color },
          }),
        );
      if (p > 0)
        parts.push(
          h('div', {
            key: sg.k + 'p',
            title: sg.label + ' (previsto): ' + finFmt(p),
            style: { height: (p / max) * BAR_H, background: finHatch(sg.color) },
          }),
        );
    });
    return h(
      'div',
      {
        style: {
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-end',
          height: BAR_H + 22,
        },
      },
      h(
        'div',
        {
          style: {
            fontSize: 9,
            fontWeight: 700,
            color: side === 'inc' ? '#2E8B57' : 'var(--rojo)',
            marginBottom: 2,
            whiteSpace: 'nowrap',
          },
        },
        total >= 1 ? Math.round(total) : '',
      ),
      h(
        'div',
        {
          style: {
            width: 15,
            display: 'flex',
            flexDirection: 'column-reverse',
            borderRadius: '3px 3px 0 0',
            overflow: 'hidden',
          },
        },
        parts,
      ),
    );
  }
  const sel = rows.find((r) => r.key === selKey) || rows[0];
  function detailRow(def, conf, prev) {
    const [k, label, color] = def;
    if (!conf[k] && !prev[k]) return null;
    return h(
      'tr',
      { key: k },
      h(
        'td',
        { style: { padding: '3px 6px' } },
        color &&
          h('span', {
            style: {
              display: 'inline-block',
              width: 9,
              height: 9,
              background: color,
              borderRadius: 2,
              marginRight: 5,
            },
          }),
        label,
      ),
      h(
        'td',
        { style: { textAlign: 'right', padding: '3px 6px' } },
        conf[k] ? finFmt(conf[k], true) : '—',
      ),
      h(
        'td',
        {
          style: {
            textAlign: 'right',
            padding: '3px 6px',
            color: 'var(--gris)',
            fontStyle: 'italic',
          },
        },
        prev[k] ? finFmt(prev[k], true) : '—',
      ),
    );
  }
  const monthName = (r) => MN[r.month] + ' ' + r.year;
  const tableDefs = [
    [
      'Ingresos: cuotas, matrículas y bonos',
      (r) => r.inc.cuotas + r.inc.matricula + r.inc.bonos,
      (r) => r.incP.cuotas + r.incP.matricula + r.incP.bonos,
      null,
    ],
    ['Ingresos: talleres', (r) => r.inc.talleres, (r) => r.incP.talleres, FIN_MOSTAZA],
    ['Ingresos: cumpleaños', (r) => r.inc.cumples, (r) => r.incP.cumples, FIN_NARANJA],
    [
      'Gastos fijos y otros',
      (r) => r.exp.fijos + r.exp.otros,
      (r) => r.expP.fijos + r.expP.otros,
      null,
    ],
    [
      'Profesoras (clases + ajustes)',
      (r) => r.exp.profesoras + r.exp.ajustes,
      (r) => r.expP.profesoras + r.expP.ajustes,
      null,
    ],
    [
      'Talleres: profesora + materiales',
      (r) => r.exp.talleresProf + r.exp.talleresMat,
      (r) => r.expP.talleresProf + r.expP.talleresMat,
      FIN_MOSTAZA,
    ],
    ['Cumpleaños: profesora', (r) => r.exp.cumplesProf, (r) => r.expP.cumplesProf, FIN_NARANJA],
  ];
  const legendItem = (color, text, hatched?: any) =>
    h(
      'span',
      { key: text, style: { marginRight: 12, whiteSpace: 'nowrap' } },
      h('span', {
        style: {
          display: 'inline-block',
          width: 10,
          height: 10,
          background: hatched ? finHatch(color) : color,
          borderRadius: 2,
          marginRight: 4,
          verticalAlign: 'middle',
        },
      }),
      text,
    );
  return h(
    'div',
    null,
    h(
      'div',
      {
        style: {
          display: 'flex',
          alignItems: 'flex-end',
          gap: 10,
          overflowX: 'auto',
          paddingTop: 6,
        },
      },
      rows.map((r) =>
        h(
          'div',
          {
            key: r.key,
            onClick: () => setSelKey(r.key),
            style: {
              cursor: 'pointer',
              minWidth: 46,
              padding: '2px 3px',
              borderRadius: 8,
              background: r.key === sel.key ? '#EEF5FF' : 'transparent',
              outline: r.key === currentKey ? '1px dashed var(--azul-claro)' : 'none',
            },
          },
          h(
            'div',
            {
              style: { display: 'flex', alignItems: 'flex-end', gap: 3, justifyContent: 'center' },
            },
            bar(r, 'inc'),
            bar(r, 'exp'),
          ),
          (() => {
            const tot = FIN_METHODS.reduce((t, [k]) => t + r.mInc[k] + r.mIncP[k], 0);
            return h(
              'div',
              {
                title: FIN_METHODS.map(([k, l]) => l + ': ' + finFmt(r.mInc[k] + r.mIncP[k])).join(
                  ' · ',
                ),
                style: {
                  display: 'flex',
                  height: 5,
                  borderRadius: 3,
                  overflow: 'hidden',
                  margin: '3px 4px 0',
                  background: '#EEF2F8',
                },
              },
              tot > 0 &&
                FIN_METHODS.map(
                  ([k, , col]) =>
                    r.mInc[k] + r.mIncP[k] > 0 &&
                    h('div', {
                      key: k,
                      style: {
                        width: ((r.mInc[k] + r.mIncP[k]) / tot) * 100 + '%',
                        background: col,
                      },
                    }),
                ),
            );
          })(),
          h(
            'div',
            { style: { fontSize: 10, color: 'var(--gris)', textAlign: 'center', marginTop: 3 } },
            MN[r.month].slice(0, 3) + ' ' + String(r.year).slice(2),
          ),
          h(
            'div',
            {
              style: {
                fontSize: 10,
                fontWeight: 700,
                textAlign: 'center',
                color: r.balanceTotal >= 0 ? '#2E8B57' : 'var(--rojo)',
              },
            },
            (r.balanceTotal >= 0 ? '+' : '') + Math.round(r.balanceTotal),
          ),
        ),
      ),
    ),
    h(
      'div',
      { style: { fontSize: 11, color: 'var(--gris)', marginTop: 4 } },
      'Cada mes: barra izquierda = ingresos, derecha = gastos. Debajo, el balance del mes (con la previsión incluida). Toca un mes para ver el detalle.',
    ),
    h(
      'div',
      { style: { fontSize: 12, marginTop: 8, lineHeight: 1.9 } },
      h(
        'div',
        null,
        h('b', null, 'Ingresos: '),
        FIN_INC_SEGS.map((s) => legendItem(s.color, s.label)),
      ),
      h(
        'div',
        null,
        h('b', null, 'Gastos: '),
        FIN_EXP_SEGS.map((s) => legendItem(s.color, s.label)),
      ),
      h(
        'div',
        null,
        h('b', null, 'Cómo se cobra (tira bajo cada mes): '),
        FIN_METHODS.map(([k, l, col]) => legendItem(col, l)),
      ),
      h('div', null, legendItem('#888', 'Rayado = previsto o pendiente (aún sin confirmar)', true)),
    ),
    h(
      'div',
      { className: 'card', style: { marginTop: 12, background: '#F7FAFF', boxShadow: 'none' } },
      h(
        'h4',
        { style: { margin: '0 0 6px' } },
        'Detalle de ',
        monthName(sel),
        sel.key === currentKey ? ' (mes en curso)' : sel.key < currentKey ? '' : ' (previsión)',
      ),
      h(
        'div',
        { style: { overflowX: 'auto' } },
        h(
          'table',
          { style: { width: '100%', fontSize: 12, borderCollapse: 'collapse' } },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('th', { style: { textAlign: 'left', padding: '3px 6px' } }, ''),
              h('th', { style: { textAlign: 'right', padding: '3px 6px' } }, 'Confirmado'),
              h('th', { style: { textAlign: 'right', padding: '3px 6px' } }, 'Previsto'),
            ),
          ),
          h(
            'tbody',
            null,
            h(
              'tr',
              { key: 'hi' },
              h(
                'td',
                {
                  colSpan: 3,
                  style: { padding: '6px 6px 2px', fontWeight: 700, color: '#2E8B57' },
                },
                'Ingresos',
              ),
            ),
            FIN_DETAIL_INC.map((d) => detailRow(d, sel.inc, sel.incP)),
            h(
              'tr',
              { key: 'ti', style: { borderTop: '1px solid #D8E3F5', fontWeight: 700 } },
              h('td', { style: { padding: '3px 6px' } }, 'Total ingresos'),
              h(
                'td',
                { style: { textAlign: 'right', padding: '3px 6px' } },
                finFmt(sel.incomeConf, true),
              ),
              h(
                'td',
                {
                  style: {
                    textAlign: 'right',
                    padding: '3px 6px',
                    color: 'var(--gris)',
                    fontStyle: 'italic',
                  },
                },
                finFmt(sel.incomePrev, true),
              ),
            ),
            FIN_METHODS.map(([k, l, col]) =>
              sel.mInc[k] || sel.mIncP[k]
                ? h(
                    'tr',
                    { key: 'm' + k, style: { fontSize: 11 } },
                    h(
                      'td',
                      { style: { padding: '1px 6px 1px 18px', color: 'var(--gris)' } },
                      h('span', {
                        style: {
                          display: 'inline-block',
                          width: 8,
                          height: 8,
                          background: col,
                          borderRadius: 2,
                          marginRight: 5,
                        },
                      }),
                      'de los cuales, ' + l.replace(/^\S+ /, ''),
                    ),
                    h(
                      'td',
                      { style: { textAlign: 'right', padding: '1px 6px', color: 'var(--gris)' } },
                      sel.mInc[k] ? finFmt(sel.mInc[k], true) : '—',
                    ),
                    h(
                      'td',
                      {
                        style: {
                          textAlign: 'right',
                          padding: '1px 6px',
                          color: 'var(--gris)',
                          fontStyle: 'italic',
                        },
                      },
                      sel.mIncP[k] ? finFmt(sel.mIncP[k], true) : '—',
                    ),
                  )
                : null,
            ),
            h(
              'tr',
              { key: 'he' },
              h(
                'td',
                {
                  colSpan: 3,
                  style: { padding: '8px 6px 2px', fontWeight: 700, color: 'var(--rojo)' },
                },
                'Gastos',
              ),
            ),
            FIN_DETAIL_EXP.map((d) => detailRow(d, sel.exp, sel.expP)),
            h(
              'tr',
              { key: 'te', style: { borderTop: '1px solid #D8E3F5', fontWeight: 700 } },
              h('td', { style: { padding: '3px 6px' } }, 'Total gastos'),
              h(
                'td',
                { style: { textAlign: 'right', padding: '3px 6px' } },
                finFmt(sel.expenseConf, true),
              ),
              h(
                'td',
                {
                  style: {
                    textAlign: 'right',
                    padding: '3px 6px',
                    color: 'var(--gris)',
                    fontStyle: 'italic',
                  },
                },
                finFmt(sel.expensePrev, true),
              ),
            ),
            h(
              'tr',
              { key: 'bal', style: { borderTop: '2px solid #D8E3F5', fontWeight: 800 } },
              h('td', { style: { padding: '5px 6px' } }, 'Balance del mes'),
              h(
                'td',
                {
                  style: {
                    textAlign: 'right',
                    padding: '5px 6px',
                    color: sel.balanceConf >= 0 ? '#2E8B57' : 'var(--rojo)',
                  },
                },
                finFmt(sel.balanceConf, true),
              ),
              h(
                'td',
                {
                  style: {
                    textAlign: 'right',
                    padding: '5px 6px',
                    color: sel.balanceTotal >= 0 ? '#2E8B57' : 'var(--rojo)',
                  },
                },
                'con previsión: ' + finFmt(sel.balanceTotal, true),
              ),
            ),
          ),
        ),
      ),
      sel.notes.length > 0 &&
        h(
          'div',
          { style: { marginTop: 8, fontSize: 12, color: '#8a5a00' } },
          sel.notes.map((n, i) => h('div', { key: i, style: { marginBottom: 4 } }, '⚠️ ', n)),
        ),
    ),
    h(
      'div',
      { style: { marginTop: 10 } },
      h(
        'button',
        {
          className: 'btn-ghost',
          style: { padding: '6px 12px', fontSize: 12 },
          onClick: () => setShowTable((s) => !s),
        },
        showTable ? 'Ocultar tabla de todos los meses' : 'Ver tabla de todos los meses',
      ),
    ),
    showTable &&
      h(
        'div',
        { style: { overflowX: 'auto', marginTop: 8 } },
        h(
          'table',
          { style: { fontSize: 11, borderCollapse: 'collapse', minWidth: 760 } },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('th', { style: { textAlign: 'left', padding: '3px 6px' } }, ''),
              rows.map((r) =>
                h(
                  'th',
                  { key: r.key, style: { textAlign: 'right', padding: '3px 6px' } },
                  MN[r.month].slice(0, 3) + ' ' + String(r.year).slice(2),
                ),
              ),
            ),
          ),
          h(
            'tbody',
            null,
            tableDefs.map(([label, fc, fp, color]: any) =>
              h(
                'tr',
                { key: label },
                h(
                  'td',
                  { style: { padding: '3px 6px', whiteSpace: 'nowrap' } },
                  color &&
                    h('span', {
                      style: {
                        display: 'inline-block',
                        width: 9,
                        height: 9,
                        background: color,
                        borderRadius: 2,
                        marginRight: 5,
                      },
                    }),
                  label,
                ),
                rows.map((r) => {
                  const c = fc(r),
                    p = fp(r);
                  return h(
                    'td',
                    {
                      key: r.key,
                      title: p
                        ? 'Confirmado ' + finFmt(c, true) + ' + previsto ' + finFmt(p, true)
                        : '',
                      style: {
                        textAlign: 'right',
                        padding: '3px 6px',
                        fontStyle: p ? 'italic' : 'normal',
                        color: p ? 'var(--gris)' : 'inherit',
                      },
                    },
                    c + p ? finFmt(c + p) : '—',
                  );
                }),
              ),
            ),
            FIN_METHODS.map(([k, l, col]) =>
              h(
                'tr',
                {
                  key: 'mm' + k,
                  style: { borderTop: k === 'transferencia' ? '1px solid #D8E3F5' : 'none' },
                },
                h(
                  'td',
                  { style: { padding: '3px 6px', whiteSpace: 'nowrap' } },
                  h('span', {
                    style: {
                      display: 'inline-block',
                      width: 9,
                      height: 9,
                      background: col,
                      borderRadius: 2,
                      marginRight: 5,
                    },
                  }),
                  'Ingresos cobrados: ' + l.replace(/^\S+ /, ''),
                ),
                rows.map((r) => {
                  const v = r.mInc[k] + r.mIncP[k];
                  return h(
                    'td',
                    { key: r.key, style: { textAlign: 'right', padding: '3px 6px' } },
                    v ? finFmt(v) : '—',
                  );
                }),
              ),
            ),
            h(
              'tr',
              { key: 't1', style: { borderTop: '2px solid #D8E3F5', fontWeight: 700 } },
              h('td', { style: { padding: '3px 6px' } }, 'Balance confirmado'),
              rows.map((r) =>
                h(
                  'td',
                  {
                    key: r.key,
                    style: {
                      textAlign: 'right',
                      padding: '3px 6px',
                      color: r.balanceConf >= 0 ? '#2E8B57' : 'var(--rojo)',
                    },
                  },
                  finFmt(r.balanceConf),
                ),
              ),
            ),
            h(
              'tr',
              { key: 't2', style: { fontWeight: 700 } },
              h('td', { style: { padding: '3px 6px' } }, 'Balance con previsión'),
              rows.map((r) =>
                h(
                  'td',
                  {
                    key: r.key,
                    style: {
                      textAlign: 'right',
                      padding: '3px 6px',
                      color: r.balanceTotal >= 0 ? '#2E8B57' : 'var(--rojo)',
                    },
                  },
                  finFmt(r.balanceTotal),
                ),
              ),
            ),
          ),
        ),
      ),
    showTable &&
      h(
        'div',
        { style: { fontSize: 11, color: 'var(--gris)', marginTop: 4 } },
        'Cursiva = incluye importes previstos o pendientes de confirmar.',
      ),
  );
}
