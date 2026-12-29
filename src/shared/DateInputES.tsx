import { useMemo, useState } from 'react';
import { MN, NOW } from '../domain/dates';

export function DateInputES({ value, onChange }) {
  const [parts, setParts] = useState(() => {
    const [y, m, d] = value ? value.split('-') : ['', '', ''];
    return {
      d: d || '',
      m: m || '',
      y: y || '',
    };
  });
  const years = useMemo(() => {
    const arr = [];
    for (let yr = NOW.getFullYear(); yr >= NOW.getFullYear() - 90; yr--) arr.push(yr);
    return arr;
  }, []);
  function upd(next) {
    setParts(next);
    if (next.d && next.m && next.y) onChange(`${next.y}-${next.m}-${next.d}`);
  }
  return (
    <div
      className="row"
      style={{
        gap: 8,
      }}
    >
      <select
        style={{
          flex: 1,
        }}
        value={parts.d}
        onChange={(e) =>
          upd({
            ...parts,
            d: e.target.value,
          })
        }
      >
        <option value="">Día</option>
        {Array.from(
          {
            length: 31,
          },
          (_, i) => String(i + 1).padStart(2, '0'),
        ).map((dd) => (
          <option key={dd} value={dd}>
            {dd}
          </option>
        ))}
      </select>
      <select
        style={{
          flex: 1.3,
        }}
        value={parts.m}
        onChange={(e) =>
          upd({
            ...parts,
            m: e.target.value,
          })
        }
      >
        <option value="">Mes</option>
        {MN.slice(1).map((name, i) => (
          <option key={name} value={String(i + 1).padStart(2, '0')}>
            {name}
          </option>
        ))}
      </select>
      <select
        style={{
          flex: 1,
        }}
        value={parts.y}
        onChange={(e) =>
          upd({
            ...parts,
            y: e.target.value,
          })
        }
      >
        <option value="">Año</option>
        {years.map((yr) => (
          <option key={yr} value={yr}>
            {yr}
          </option>
        ))}
      </select>
    </div>
  );
}
