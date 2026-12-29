import type { Page } from '@playwright/test';
import { expect, login, openTab, test } from './fixtures';
import { TABS } from './fixtures/tabs';

// Si algo se sale por la derecha, el navegador ensancha la página y la barra inferior deja de responder
async function expectNoOverflow(page: Page): Promise<void> {
  const width = page.viewportSize()!.width;
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(width + 1);
}

test.use({ viewport: { width: 360, height: 780 } });

test('la barra inferior cambia de pestaña, también desde Pagos', async ({ page }) => {
  await login(page, 'alumno1');
  for (const label of ['Pagos', 'Recup.', 'Avisos', 'Mi clase']) {
    const item = page.locator('.bottomnav-item', { hasText: label });
    await item.tap();
    await expect(item).toHaveClass(/active/);
  }
});

for (const { id, key, tabs } of TABS) {
  for (const tab of tabs) {
    test(`${id}: ${tab} cabe en la pantalla`, async ({ page }) => {
      await openTab(page, id, key, tab);
      await expect(page.locator('.loader')).toHaveCount(0);
      await expect(page.locator('.container').first()).toContainText(/\S{3}/);
      await expectNoOverflow(page);
    });
  }
}

test('la lista de bonos regalo cabe en la pantalla', async ({ page }) => {
  await openTab(page, 'direccion', 'canvas_tab_ceo', 'vouchers');
  await page.locator('.tab', { hasText: 'Bonos regalo' }).click();
  await expect(page.locator('table')).toContainText('CANVAS-DEMO');
  await expectNoOverflow(page);
});
