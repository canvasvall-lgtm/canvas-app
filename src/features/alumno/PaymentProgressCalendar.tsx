import { SCHOOL_MONTHS } from '../../domain/course';
import { CM, CY, MN } from '../../domain/dates';

export function PaymentProgressCalendar({ payments, enrollStartYear, enrollStartMonth }) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 3,
      }}
    >
      {SCHOOL_MONTHS.map((m) => {
        const before =
          enrollStartYear &&
          (m.year < enrollStartYear || (m.year === enrollStartYear && m.month < enrollStartMonth));
        const isPastOrCurrent = m.year < CY || (m.year === CY && m.month <= CM);
        const p = payments.find((pp) => pp.year === m.year && pp.month === m.month);
        let bg, txt;
        if (before) {
          bg = '#E2E8F0';
          txt = '#94A3B8';
        } else if (p?.status === 'validated') {
          bg = 'var(--verde)';
          txt = '#fff';
        } else if (isPastOrCurrent) {
          bg = 'var(--rojo)';
          txt = '#fff';
        } else {
          bg = 'var(--mostaza)';
          txt = '#fff';
        }
        return (
          <div
            key={m.year + '-' + m.month}
            title={`${MN[m.month]} ${m.year}${p?.status === 'validated' ? ' · validado' : isPastOrCurrent && !before ? ' · pendiente' : ''}`}
            style={{
              width: 22,
              height: 22,
              borderRadius: 6,
              background: bg,
              color: txt,
              fontSize: 9,
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {MN[m.month].slice(0, 1).toUpperCase()}
          </div>
        );
      })}
    </div>
  );
}
