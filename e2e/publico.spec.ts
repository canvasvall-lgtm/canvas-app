import { expect, test } from './fixtures';

test('el horario público muestra las clases sin iniciar sesión', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Ver clases disponibles').click();
  await page.getByRole('button', { name: 'Jueves' }).click();
  await expect(page.locator('#root')).toContainText('Acuarela');
});

test('una alumna nueva crea su cuenta y pasa a elegir clase', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Empieza en CANVAS').click();
  await page.locator('input:not([type])').first().fill('Alba Demo Prieto');
  await page.locator('input[type=email]').fill('alba@demo.canvas');
  await page.locator('input[type=password]').nth(0).fill('secreta1');
  await page.locator('input[type=password]').nth(1).fill('secreta1');
  const birth = page.locator('select');
  await birth.nth(0).selectOption({ label: '14' });
  await birth.nth(1).selectOption({ label: 'Mayo' });
  await birth.nth(2).selectOption({ label: '1995' });
  await page.getByRole('button', { name: 'Siguiente →' }).click();
  await expect(page.locator('#root')).toContainText('Paso 2');
});

test('las contraseñas distintas no crean la cuenta', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Empieza en CANVAS').click();
  await page.locator('input:not([type])').first().fill('Alba Demo Prieto');
  await page.locator('input[type=email]').fill('alba@demo.canvas');
  await page.locator('input[type=password]').nth(0).fill('secreta1');
  await page.locator('input[type=password]').nth(1).fill('secreta2');
  await page.getByRole('button', { name: 'Siguiente →' }).click();
  await expect(page.getByText('Las dos contraseñas no coinciden.')).toBeVisible();
});

test('el enlace de un bono regalo lo enseña, y uno inventado no', async ({ page }) => {
  await page.goto('/?bono=CANVAS-DEMO');
  await expect(page.getByRole('button', { name: 'Descargar imagen' })).toBeVisible();
  await page.goto('/?bono=NO-EXISTE');
  await expect(page.getByText('No encontramos este bono')).toBeVisible();
});
