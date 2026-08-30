import { expect, test } from '@playwright/test';

test('主管唯讀角色只能檢視營運資料與操作稽核', async ({ page }) => {
  await page.goto('./#/login');
  await page.getByRole('button', { name: '主管唯讀' }).click();
  await page.getByRole('button', { name: '登入工作區' }).click();

  await expect(page.getByText('營運主管')).toBeVisible();
  await expect(page.getByText('主管唯讀', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '出貨作業' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '建立出貨單' })).toHaveCount(0);

  await page.getByRole('link', { name: '庫存管理' }).click();
  await expect(page.getByRole('button', { name: '建立入庫' })).toHaveCount(0);

  await page.getByRole('link', { name: '系統狀態' }).click();
  await expect(page.getByRole('heading', { name: '系統營運狀態' })).toBeVisible();
  await expect(page.getByText('Cloudflare D1・connected')).toBeVisible();
  await expect(page.getByText('操作稽核', { exact: true })).toBeVisible();
});
