import { describe, expect, it } from 'vitest';
import { buildRecoveryCredits, creditsAvailableAt, creditsStillAvailable } from './recovery';

describe('créditos de recuperación', () => {
  it('cada mes con faltas da un solo crédito, hasta 30 días después de la primera', () => {
    const credits = buildRecoveryCredits(
      [{ session_date: '2026-10-21' }, { session_date: '2026-10-07' }],
      [],
    );
    expect(credits).toEqual([{ from: '2026-10-01', until: '2026-11-06' }]);
  });
  it('los que da dirección valen su mes y 30 días más', () => {
    expect(buildRecoveryCredits(null, [{ year: 2026, month: 10, amount: 2 }])).toEqual([
      { from: '2026-10-01', until: '2026-11-30' },
      { from: '2026-10-01', until: '2026-11-30' },
    ]);
  });
  it('un crédito se gasta una sola vez', () => {
    const credits = [{ from: '2026-10-01', until: '2026-11-06' }];
    expect(creditsAvailableAt(credits, [], '2026-10-15')).toBe(1);
    expect(creditsAvailableAt(credits, ['2026-10-14'], '2026-10-15')).toBe(0);
    expect(creditsAvailableAt(credits, [], '2026-11-07')).toBe(0);
  });
  it('se gasta primero el que antes caduca', () => {
    const credits = [
      { from: '2026-10-01', until: '2026-11-30' },
      { from: '2026-10-01', until: '2026-10-20' },
    ];
    // La del 15 usa el que caduca el 20; el otro sigue sirviendo en noviembre
    expect(creditsAvailableAt(credits, ['2026-10-15'], '2026-11-25')).toBe(1);
    expect(creditsStillAvailable(credits, ['2026-10-15'], '2026-11-01')).toBe(1);
  });
});
