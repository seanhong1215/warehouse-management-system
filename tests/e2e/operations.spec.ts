import { expect, test, type Page } from '@playwright/test';

async function chooseOption(page: Page, label: string, option: string) {
  await page.getByLabel(label, { exact: true }).click();
  await page.getByRole('option', { name: option }).click();
}

async function login(page: Page) {
  await page.goto('./#/login');
  await page.getByRole('button', { name: '填入試用帳號' }).click();
  await page.getByRole('button', { name: '登入工作區' }).click();
}

async function createSingleOrder(page: Page, quantity: number) {
  await page.getByRole('link', { name: '建立出貨單' }).click();
  await chooseOption(page, '客戶', 'C-24018・森野生活選物');
  await chooseOption(page, '聯絡人', '林佳穎・0912-345-678');
  await page.getByRole('button', { name: '儲存並繼續' }).click();
  await chooseOption(page, '商品 / SKU', 'SKU-A1024・商品 A｜輕量收納箱');
  await page.getByLabel('數量').fill(String(quantity));
  await page.getByRole('button', { name: '儲存並繼續' }).click();
  await chooseOption(page, '出貨倉庫', 'WH-N01・北區物流中心');
  await page.getByRole('button', { name: '儲存並繼續' }).click();
  await page.getByRole('button', { name: '儲存並繼續' }).click();
  await page.getByRole('button', { name: '確認建立出貨單' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
});

test('入庫過帳後同步更新可用庫存與流水', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: '庫存管理' }).click();
  await page.getByRole('button', { name: '建立入庫' }).click();
  await chooseOption(page, '商品', 'SKU-A1024・商品 A｜輕量收納箱');
  await chooseOption(page, '來源／作業倉庫', '北區物流中心');
  await page.getByLabel('數量').fill('5');
  await page.getByLabel('異動原因').fill('供應商到貨');
  await page.getByRole('button', { name: '確認過帳' }).click();
  await chooseOption(page, '倉庫', '北區物流中心');
  const row = page
    .getByRole('row')
    .filter({ hasText: 'SKU-A1024' })
    .filter({ hasText: '北區物流中心' });
  await expect(row).toContainText('23');
  await row.getByRole('link', { name: '查看流水' }).click();
  await expect(page.getByText('供應商到貨')).toBeVisible();
  await expect(page.getByText('+5')).toBeVisible();
});

test('庫存詳情在行動版不會造成頁面橫向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await login(page);
  await page.getByRole('button', { name: '開啟選單' }).click();
  await page.getByRole('link', { name: '庫存管理' }).click();
  const row = page
    .getByRole('row')
    .filter({ hasText: 'SKU-A1024' })
    .filter({ hasText: '北區物流中心' });
  await row.getByRole('link', { name: '查看流水' }).click();

  await expect(page.getByTestId('inventory-detail-title')).toBeVisible();
  await expect(page.getByText('INVENTORY DETAIL', { exact: true })).toBeVisible();
  const viewport = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.clientWidth);
});

test('缺貨訂單在補貨後自動配置並結束異常', async ({ page }) => {
  await login(page);
  await createSingleOrder(page, 19);
  await page.getByRole('link', { name: '查看訂單詳情' }).click();
  await expect(page.getByText('待補貨', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: '庫存管理' }).click();
  await page.getByRole('button', { name: '建立入庫' }).click();
  await chooseOption(page, '商品', 'SKU-A1024・商品 A｜輕量收納箱');
  await chooseOption(page, '來源／作業倉庫', '北區物流中心');
  await page.getByLabel('數量').fill('1');
  await page.getByLabel('異動原因').fill('缺貨補充');
  await page.getByRole('button', { name: '確認過帳' }).click();
  await page.getByRole('link', { name: '訂單中心' }).click();
  await page.getByRole('link', { name: '查看詳情' }).click();
  await expect(page.getByText('待揀貨', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: '異常追蹤' }).click();
  await expect(page.getByText('已結案')).toBeVisible();
});
