import { expect, test, type Page } from '@playwright/test';

async function login(page: Page) {
  await page.goto('./#/login');
  await page.getByRole('button', { name: '填入試用帳號' }).click();
  await page.getByRole('button', { name: '登入工作區' }).click();
  await expect(page.getByRole('heading', { name: '倉儲營運總覽' })).toBeVisible();
}

async function chooseOption(page: Page, label: string, option: string) {
  await page.getByLabel(label, { exact: true }).click();
  await page.getByRole('option', { name: option }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
});

test('建立三品項訂單並完成揀貨、出貨與配送', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: '建立出貨單' }).click();
  await expect(page.getByRole('heading', { name: '建立出貨單' })).toBeVisible();

  await chooseOption(page, '客戶', 'C-24018・森野生活選物');
  await chooseOption(page, '聯絡人', '林佳穎・0912-345-678');
  await page.getByRole('button', { name: '儲存並繼續' }).click();

  await chooseOption(page, '商品 / SKU', 'SKU-A1024・商品 A｜輕量收納箱');
  await page.getByLabel('數量').fill('10');
  await page.getByRole('button', { name: '新增商品' }).click();
  const productSelects = page.getByLabel('商品 / SKU');
  await productSelects.nth(1).click();
  await page.getByRole('option', { name: 'SKU-B0520・商品 B｜模組層架' }).click();
  await page.getByLabel('數量').nth(1).fill('5');
  await page.getByRole('button', { name: '新增商品' }).click();
  await productSelects.nth(2).click();
  await page.getByRole('option', { name: 'SKU-C2088・商品 C｜防潮整理袋' }).click();
  await page.getByLabel('數量').nth(2).fill('20');
  await page.getByRole('button', { name: '儲存並繼續' }).click();

  await chooseOption(page, '出貨倉庫', 'WH-N01・北區物流中心');
  await page.getByRole('button', { name: '儲存並繼續' }).click();
  await expect(page.getByRole('heading', { name: '物流與收件資訊' })).toBeVisible();
  await page.getByRole('button', { name: '儲存並繼續' }).click();
  await expect(page.getByText('商品明細・共 35 件')).toBeVisible();
  await page.getByRole('button', { name: '確認建立出貨單' }).click();
  await expect(page.getByRole('heading', { name: '出貨訂單建立完成' })).toBeVisible();
  await expect(page.getByTestId('created-order')).toHaveText('SO-20260828-001');
  await page.getByRole('link', { name: '查看訂單詳情' }).click();
  await expect(page.getByText('待揀貨', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '開始揀貨' }).click();
  await page.getByRole('button', { name: '完成揀貨' }).click();
  await page.getByRole('button', { name: '確認出貨' }).click();
  await page.getByRole('button', { name: '完成配送' }).click();
  await expect(page.getByText('已完成', { exact: true })).toBeVisible();
});

test('草稿在重新整理後保留目前內容', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: '建立出貨單' }).click();
  await chooseOption(page, '客戶', 'C-24018・森野生活選物');
  await chooseOption(page, '聯絡人', '林佳穎・0912-345-678');
  await page.waitForTimeout(350);
  await page.reload();
  await expect(page.getByLabel('客戶', { exact: true })).toHaveText(/森野生活選物/);
});

test('庫存不足時建立待補貨訂單與異常', async ({ page }) => {
  await login(page);
  await page.getByRole('link', { name: '建立出貨單' }).click();
  await chooseOption(page, '客戶', 'C-24018・森野生活選物');
  await chooseOption(page, '聯絡人', '林佳穎・0912-345-678');
  await page.getByRole('button', { name: '儲存並繼續' }).click();
  await chooseOption(page, '商品 / SKU', 'SKU-A1024・商品 A｜輕量收納箱');
  await page.getByLabel('數量').fill('19');
  await page.getByRole('button', { name: '儲存並繼續' }).click();
  await chooseOption(page, '出貨倉庫', 'WH-N01・北區物流中心');
  await page.getByRole('button', { name: '儲存並繼續' }).click();
  await expect(page.getByRole('heading', { name: '物流與收件資訊' })).toBeVisible();
  await page.getByRole('button', { name: '儲存並繼續' }).click();
  await page.getByRole('button', { name: '確認建立出貨單' }).click();
  await expect(page.getByText(/進入待補貨並建立異常案件/)).toBeVisible();
  await page.getByRole('link', { name: '查看訂單詳情' }).click();
  await expect(page.getByText('待補貨', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /EX-0001/ })).toBeVisible();
});
