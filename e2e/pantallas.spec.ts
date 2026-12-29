import { expect, openTab, test } from './fixtures';
import { TABS } from './fixtures/tabs';

// Todas las pestañas de todos los perfiles se abren con datos y sin errores
for (const { id, key, tabs } of TABS) {
  for (const tab of tabs) {
    test(`${id}: ${tab}`, async ({ page }) => {
      await openTab(page, id, key, tab);
      await expect(page.locator('.loader')).toHaveCount(0);
      expect((await page.locator('.container').first().innerText()).length).toBeGreaterThan(80);
    });
  }
}
