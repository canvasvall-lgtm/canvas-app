import { expect, login, openTab, test } from './fixtures';

test('entra y ve sus clases del día', async ({ page }) => {
  await login(page, 'profesora');
  await expect(page.getByText('Hola, Luz')).toBeVisible();
  await expect(page.locator('#root')).toContainText('Dibujo y Pintura Juvenil');
});

test('marca un pedido de material como comprado', async ({ page }) => {
  await openTab(page, 'profesora', 'canvas_tab_teacher', 'materiales');
  await expect(page.getByText('Óleo blanco de titanio')).toBeVisible();
  await page.getByRole('button', { name: 'Comprado' }).click();
  await expect(page.getByRole('button', { name: '✅ Comprado' })).toHaveCount(0);
});
