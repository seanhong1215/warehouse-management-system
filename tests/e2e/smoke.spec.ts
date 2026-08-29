import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
});

test('Demo 登入後顯示完整營運總覽', async ({ page }) => {
  await page.goto('./#/login');
  await page.getByRole('button', { name: '一鍵填入 Demo 帳號' }).click();
  await expect(page.getByLabel('電子信箱')).toHaveValue('demo@flowops.tw');
  await page.getByRole('button', { name: '登入工作區' }).click();
  await expect(page).toHaveURL(/#\/dashboard$/);
  await expect(page.getByRole('heading', { name: '倉儲營運總覽' })).toBeVisible();
  await expect(page.getByText('今日出貨')).toBeVisible();
  await expect(page.getByText('每日出入庫量')).toBeVisible();
});

test('360px 畫面可開啟主選單', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('./#/login');
  await page.getByRole('button', { name: '一鍵填入 Demo 帳號' }).click();
  await page.getByRole('button', { name: '登入工作區' }).click();
  await page.getByRole('button', { name: '開啟選單' }).click();
  await expect(page.getByText('WAREHOUSE OS')).toBeVisible();
});
