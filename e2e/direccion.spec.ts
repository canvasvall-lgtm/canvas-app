import { expect, login, openTab, test } from './fixtures';

test('entra y ve los avisos pendientes', async ({ page }) => {
  await login(page, 'direccion');
  await expect(page.getByText('1 bono regalo por validar')).toBeVisible();
});

test('valida un justificante', async ({ page }) => {
  await openTab(page, 'direccion', 'canvas_tab_ceo', 'payments');
  await expect(page.getByText('1 justificante pendiente de validar')).toBeVisible();
  await page.getByRole('button', { name: 'Validar', exact: true }).click();
  await expect(page.getByText('1 justificante pendiente de validar')).toHaveCount(0);
});

test('un gasto nuevo suma en el total del mes', async ({ page }) => {
  await openTab(page, 'direccion', 'canvas_tab_ceo', 'expenses');
  await expect(page.getByText('Total: 342.3€')).toBeVisible();
  await page.getByPlaceholder('Concepto').fill('Lienzos');
  await page.getByPlaceholder('Importe €').fill('57.70');
  await page.getByRole('button', { name: 'Añadir', exact: true }).click();
  await expect(page.getByText('Total: 400€')).toBeVisible();
});

test('un ajuste guardado se aplica sin recargar', async ({ page }) => {
  await openTab(page, 'direccion', 'canvas_tab_ceo', 'settings');
  await page.locator('input[type=number]').first().fill('15');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Guardado y aplicado')).toBeVisible();
  await page.locator('.bottomnav-item', { hasText: 'Condiciones' }).click();
  await expect(page.locator('#root')).toContainText(/15 ?€/);
});
