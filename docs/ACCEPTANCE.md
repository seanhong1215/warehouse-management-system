# FlowOps 驗收清單

## 啟動

```bash
npm install
npm run build
npm run preview
```

開啟 `http://127.0.0.1:4173/#/login`，使用頁面提供的試用帳號登入。驗收前可在 Dashboard 使用「重置試用資料」回復初始狀態。

## 驗收流程

1. 前往庫存管理，篩選北區物流中心，確認 SKU-A1024 可用量為 18。
2. 建立 SKU-A1024 入庫 5 件，確認可用量成為 23，詳情頁存在 `+5` 入庫流水。
3. 建立 SKU-A1024 × 10 出貨訂單，確認狀態為待揀貨、保留量增加 10。
4. 依序執行開始揀貨、完成揀貨、確認出貨、完成配送；確認出貨時帳面量與保留量同步扣除。
5. 重置資料後建立 SKU-A1024 × 19，確認訂單為待補貨並產生缺貨案件。
6. 入庫 1 件，確認訂單自動轉為待揀貨，缺貨案件自動結案。
7. 建立有庫存訂單後取消，確認保留量釋放。
8. 將訂單完成後建立退貨，分別確認良品回庫、瑕疵隔離或報廢結果。
9. 建立庫間調撥與盤點，確認來源、目的及盤點流水。
10. 從訂單建立手動異常，指定負責人、開始處理並填寫結果結案。
11. 確認 Dashboard 的待處理、低庫存、配送中與異常指標會隨操作更新。
12. 以 360px 寬度確認側邊選單、列表與主要操作可使用。

本版功能導覽影片已依上述核心流程更新；後續若調整主要流程或操作介面，應重新執行驗收並同步更新影片。

## Cloudflare 全端與正式營運模擬驗收

```bash
npm run db:migrate:local
npm run dev:cloudflare
npm run test:e2e:cloudflare
```

1. 前往 `http://127.0.0.1:8787/#/login`，確認頁面說明由 Worker 驗證登入與角色權限。
2. 使用管理員帳號登入，確認側邊欄顯示「營運管理員／管理員」。
3. 完成入庫、建立訂單、狀態推進與異常處理後重新整理，確認 session 與 D1 資料仍有效。
4. 前往「系統狀態」，確認環境、部署版本、D1、伺服器時間、sandbox 到期時間及稽核筆數。
5. 確認入庫、訂單、異常與重置操作會建立含 Request ID 的稽核紀錄。
6. 使用主管唯讀帳號登入，確認沒有出貨作業、建立出貨單、建立入庫、盤點或調撥入口，且可檢視操作稽核。
7. 對未登入 API 發送 `/api/inventory`，確認回傳 `401`；缺少 CSRF 或權限不足分別回傳 `403`。
8. 使用舊庫存 `expectedVersion` 重送不同異動，確認回傳 `409`，且不新增庫存流水。
9. 使用無痕視窗開啟同一網址，確認看到獨立的初始庫存、空訂單及獨立稽核。
10. 點擊「重置試用資料」，確認只重置目前 sandbox，session 與重置稽核仍保留。
11. 確認 `/api/health` 回傳 service、environment、version、serverTime 及 `x-request-id`。
12. 確認完整 10 項 Cloudflare E2E 通過。

## Staging 遠端驗收

```powershell
$env:CLOUDFLARE_BASE_URL='https://flowops-warehouse-staging.shawnhong1215.workers.dev'
npm run test:e2e:cloudflare
Remove-Item Env:\CLOUDFLARE_BASE_URL
```

全部通過後才可將相同 commit 合併至 `master`，再由 Production workflow 套用 migration 與部署。功能導覽影片只在 Production 功能經人工確認後更新。
