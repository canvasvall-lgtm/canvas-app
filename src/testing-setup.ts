import { vi } from 'vitest';

// Los módulos de fechas calculan «hoy» al cargarse: el reloj se congela antes de importarlos.
// Martes 6 de octubre de 2026, el mismo instante que los E2E.
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-06T10:00:00Z') });
