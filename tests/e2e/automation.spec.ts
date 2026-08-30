import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto('./#/login');
  await page.getByTestId('email').fill('demo@flowops.tw');
  await page.getByTestId('password').fill('FlowOps2026!');
  await page.locator('form').getByRole('button').click();
});

test('自動上架畫面可完成收貨到庫存入帳', async ({ page }) => {
  await page.getByRole('link', { name: '自動化作業' }).click();
  await page.getByTestId('create-receipt').click();
  await page.getByTestId('receipt-product').click();
  await page.getByRole('option').first().click();
  await page.getByTestId('receipt-location').click();
  await page.getByRole('option', { name: /WH-N01-A-01/ }).click();
  await page.getByTestId('receipt-quantity').locator('input').fill('5');
  await page.getByTestId('submit-receipt').click();
  await expect(page.getByTestId('task-queued')).toBeVisible();
  await page.getByRole('button', { name: '指派 AGV' }).click();
  await expect(page.getByTestId('task-assigned')).toBeVisible();
  await page.getByRole('button', { name: '開始搬運' }).click();
  await expect(page.getByTestId('task-in_progress')).toBeVisible();
  await page.getByRole('button', { name: '完成上架' }).click();
  await expect(page.getByTestId('task-completed')).toContainText('已上架');
  await expect(page.getByText('5 / 120')).toBeVisible();
});
