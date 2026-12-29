import { createDemoData } from './demo-data';
import { createMemoryClient } from './memory-client';

// Backend de la demo y de los E2E: datos ficticios en memoria, sin red. Se pierden al recargar.
// En producción este fichero no se incluye (ver vite.config.ts).

export const sb = createMemoryClient(createDemoData());

/** Emails «enviados» en la demo: se quedan aquí y en la consola */
export const outbox: { template: string; params: Record<string, unknown> }[] = [];

export const emailjs = {
  init(): void {},
  async send(_service: string, template: string, params: Record<string, unknown>) {
    outbox.push({ template, params });
    console.info('[demo] email no enviado:', params['to_email']);
    return { status: 200, text: 'OK' };
  },
};
