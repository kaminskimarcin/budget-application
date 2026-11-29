import { expect, test } from '@playwright/test';

const description = `Wpis E2E ${Date.now()}`;

test.describe.configure({ mode: 'serial' });

test.describe('Ścieżka użytkownika - transakcje', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/#/transakcje');
    await expect(page.getByRole('heading', { name: 'Transakcje' })).toBeVisible();
    await expect(page.getByTestId('transaction-list')).toBeVisible();
  });

  test('formularz nie pozwala zapisać pustej transakcji', async ({ page }) => {
    await page.getByTestId('add-transaction').click();
    const form = page.getByTestId('transaction-form');
    await form.getByTestId('submit-btn').click();

    await expect(form.getByText('Kwota jest wymagana.')).toBeVisible();
    await expect(form.getByText('Pole „Opis” jest wymagane.')).toBeVisible();
  });

  test('użytkownik dodaje transakcję przez formularz i widzi ją na liście', async ({ page }) => {
    await page.getByTestId('add-transaction').click();
    const form = page.getByTestId('transaction-form');
    await form.getByLabel('Typ').selectOption('EXPENSE');
    await form.getByLabel('Kwota (PLN)').fill('42,50');
    await form.getByLabel('Kategoria').fill('Testy E2E');
    await form.getByLabel('Opis').fill(description);
    await form.getByTestId('submit-btn').click();

    await expect(page.getByText('Transakcja została dodana.')).toBeVisible();
    const row = page.getByTestId('transaction-row').filter({ hasText: description });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Testy E2E');
    await expect(row).toContainText('42,50');
  });

  test('użytkownik usuwa dodaną transakcję', async ({ page }) => {
    const row = page.getByTestId('transaction-row').filter({ hasText: description });
    await row.getByRole('button', { name: `Usuń: ${description}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Usuń' }).click();

    await expect(page.getByText('Transakcja została usunięta.')).toBeVisible();
    await expect(row).toHaveCount(0);
  });
});
