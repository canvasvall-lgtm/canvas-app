import { test as base, expect, type Page } from '@playwright/test';

/** Instante congelado: martes 6 de octubre de 2026. Todas las fechas «hoy» de la app salen de aquí */
export const NOW = new Date('2026-10-06T10:00:00Z');
export const PASSWORD = 'canvas-demo';

/**
 * `page` con el reloj congelado, los diálogos aceptados y dos garantías: si la app lanza una excepción
 * o intenta salir a internet, la prueba falla.
 */
export const test = base.extend<{ dialogs: string[] }>({
  dialogs: async ({}, use) => use([]),
  page: async ({ page, dialogs }, use) => {
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(`Excepción: ${e.message}`));
    page.on('dialog', async (d) => {
      dialogs.push(d.message());
      await d.accept();
    });
    await page.route(
      (url) => url.hostname !== 'localhost',
      async (route) => {
        problems.push(`Petición externa: ${route.request().url()}`);
        await route.abort();
      },
    );
    await page.clock.setFixedTime(NOW);
    await use(page);
    expect(problems).toEqual([]);
  },
});

export type Account = 'direccion' | 'profesora' | `alumno${number}`;

/** Entra por la pantalla de acceso, como cualquier persona */
export async function login(page: Page, account: Account): Promise<void> {
  await page.goto('/');
  await page.getByText('Entra en tu cuenta').click();
  await page.locator('input[type=email]').fill(`${account}@demo.canvas`);
  await page.locator('input[type=password]').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.locator('.bottomnav')).toBeVisible();
}

/** Abre directamente una pestaña con la sesión ya iniciada */
export async function openTab(page: Page, id: string, key: string, tab: string): Promise<void> {
  await page.addInitScript(
    ([user, k, t]) => {
      sessionStorage.setItem('canvas_demo_user', user);
      sessionStorage.setItem(k, t);
    },
    [id, key, tab],
  );
  await page.goto('/');
  await expect(page.locator('.bottomnav')).toBeVisible();
}

export { expect };
