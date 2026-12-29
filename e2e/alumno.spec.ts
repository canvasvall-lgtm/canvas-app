import { expect, login, openTab, test } from './fixtures';

test('entra con su cuenta, ve su clase y sale', async ({ page }) => {
  await login(page, 'alumno1');
  await expect(page.locator('#root')).toContainText('Dibujo y Pintura Adultos');
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page.getByText('Entra en tu cuenta')).toBeVisible();
});

test('una contraseña incorrecta avisa y no entra', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Entra en tu cuenta').click();
  await page.locator('input[type=email]').fill('alumno1@demo.canvas');
  await page.locator('input[type=password]').fill('incorrecta');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByText('Email o contraseña incorrectos.')).toBeVisible();
});

// Antes se quedaba en «Enviando…»: el nombre se usaba antes de declararse
test('se apunta a un taller y no puede repetir la inscripción', async ({ page }) => {
  await openTab(page, 'alumno-1', 'canvas_tab', 'talleres');
  const signUp = async () => {
    await page.getByRole('button', { name: 'Inscribirme' }).click();
    await page.locator('input:enabled').first().fill('600111222');
    await page.getByRole('button', { name: 'Confirmar inscripción' }).click();
  };
  await signUp();
  await expect(page.getByText('¡Inscripción realizada!')).toBeVisible();
  await page.getByRole('button', { name: 'Entendido' }).click();
  await signUp();
  await expect(page.getByText('Ya hay una inscripción a este taller')).toBeVisible();
});
