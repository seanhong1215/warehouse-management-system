# Cloudflare 免費全端操作與維護

## 架構

```text
React Static Assets
       ↓ 同網域
Cloudflare Worker /api/*
       ├─ Session / RBAC / CSRF / Rate Limit
       ├─ Request ID / Security Headers / Audit
       ├─ WMS Inventory / LPN / Location
       ├─ Simplified WES Task / AGV Simulation
       ↓ DB binding
Cloudflare D1（Staging / Production 隔離）
```

Worker 同時部署 React 靜態資產與 REST API。非 `/api/*` 路徑使用 SPA fallback；前端依 `VITE_DATA_MODE` 選擇 `Local*Repository` 或 `Api*Repository`，不需要維護兩套頁面。

官方文件：

- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [Wrangler D1 commands](https://developers.cloudflare.com/d1/wrangler-commands/)

## 本機全端操作

需求：Node.js 20.3 以上。

```bash
npm install
npm run db:migrate:local
npm run dev:cloudflare
```

前往 `http://127.0.0.1:8787/#/login`。Wrangler 會將本機 D1 保存於 `.wrangler/state`，此目錄不納入版本控制。

常用檢查：

```bash
npm run typecheck
npm run lint
npm run test:run
npm run test:e2e:cloudflare
npm run build:cloudflare
```

## 首次建立遠端 D1

### 1. 登入 Cloudflare

前往 [Cloudflare Dashboard](https://dash.cloudflare.com/)，建立或登入免費帳號。

也可在終端執行：

```bash
npx wrangler login
```

瀏覽器會開啟 Cloudflare 授權頁；確認授權後回到終端。

### 2. 建立資料庫

Cloudflare Dashboard 操作路徑：

```text
左側選單 → Storage & Databases → D1 SQL Database → Create database
```

Production 與 Staging 資料庫名稱：

```text
flowops-warehouse-demo
flowops-warehouse-staging
```

亦可使用 CLI：

```bash
npx wrangler d1 create flowops-warehouse-demo
npx wrangler d1 create flowops-warehouse-staging
```

建立完成後，將輸出的 `database_id` 填入根目錄 `wrangler.jsonc` 中 `DB` binding 的 `database_id`，不可保留全零 placeholder。

### 3. 套用遠端 migration

```bash
npm run db:migrate:remote
```

此指令會建立 sandbox、庫存、流水、訂單、品項、狀態歷程、異常、LPN、儲位、自動化設備、倉儲任務、任務事件與冪等鍵資料表。每次新增 migration 都必須先在本機驗證，再套用遠端。

Staging 使用獨立 binding：

```bash
npm run db:migrate:staging
npm run deploy:staging
```

目前環境：

| 環境 | Worker | D1 |
|---|---|---|
| Local | `127.0.0.1:8787` | Wrangler local D1 |
| Staging | `flowops-warehouse-staging.shawnhong1215.workers.dev` | `flowops-warehouse-staging` |
| Production | `flowops-warehouse-demo.shawnhong1215.workers.dev` | `flowops-warehouse-demo` |

### 4. 部署 workers.dev

```bash
npm run deploy:cloudflare
```

部署完成後 Wrangler 會輸出 `https://<worker-name>.<subdomain>.workers.dev`。前往該網址的 `/#/login`，完成登入、入庫、訂單、異常與 Dashboard 驗收。

也可讓完整 Cloudflare E2E 直接驗證遠端部署：

```powershell
$env:CLOUDFLARE_BASE_URL='https://<worker-name>.<subdomain>.workers.dev'
npm run test:e2e:cloudflare
Remove-Item Env:\CLOUDFLARE_BASE_URL
```

本專案不需要自訂網域、Pages project、R2、KV、Queues、Durable Objects 或付費監控。

## 公開試用資料規則

- Worker 以 HttpOnly、SameSite=Lax cookie 建立匿名 `sandboxId`。
- 帳密由 Worker 驗證，登入成功後另建立 8 小時 HttpOnly session。
- 寫入 API 必須同時通過 session、CSRF token 與角色權限。
- 登入失敗依 IP 與帳號套用 15 分鐘視窗限流。
- 每個 sandbox 擁有獨立庫存、訂單、流水、異常、LPN、儲位及設備任務資料。
- sandbox 有效期限為 24 小時。
- Cron 每日刪除過期 sandbox，外鍵 cascade 同步清除關聯資料。
- mutation 會傳送 `Idempotency-Key`，相同要求重送不會重複過帳。
- 庫存 mutation 使用版本號檢查，舊畫面寫入回傳 `409 Conflict`。
- 成功寫入會保存操作者、角色、Request ID、資源、摘要與時間。
- 重置試用資料只重建目前訪客的 sandbox，不影響其他訪客。
- 自動上架任務完成前不增加庫存；完成時以同一操作更新 LPN、儲位、庫存、流水、任務及設備狀態。
- 公開帳號為固定情境資料，不代表企業帳號生命週期或真實員工身分。

## GitHub Environment 與部署閘門

`.github/workflows/cloudflare.yml` 使用手動 `workflow_dispatch`，部署前會執行 lint、typecheck、unit、local E2E 與 Worker/D1 E2E。

GitHub repository 需設定兩個 Environment：`staging`、`production`，並配置：

```text
CLOUDFLARE_API_TOKEN
CLOUDFLARE_ACCOUNT_ID
```

- Staging 可從功能分支部署。
- Production workflow 僅接受 `master`。
- 建議 Production environment 開啟 required reviewer。
- migration 只可向前新增，不修改已套用檔案。

## 備份與回復演練

建立 SQL 匯出檔：

```bash
npm run db:backup:staging
npm run db:backup:production
```

備份輸出位於 `backups/*.sql`，已排除版本控制，不應提交可能含營運資料的匯出檔。

回復前必須先確認目標環境與檔案內容；建議先建立新的 D1，匯入後切換 binding，不直接覆蓋 Production：

```bash
npx wrangler d1 create flowops-warehouse-restore
npx wrangler d1 execute flowops-warehouse-restore --remote --file backups/flowops-production.sql
```

回復驗收需執行 `/api/health`、登入、庫存查詢、訂單查詢與完整遠端 E2E。Worker 程式回復使用 Cloudflare deployment rollback；資料庫 schema 修正使用新 migration。

## 免費方案與維護界線

- Workers Free：每日 100,000 requests、每次請求 10ms CPU。
- 靜態資產請求免費且不計入 Worker request 額度。
- D1 Free：每日 500 萬 rows read、100,000 rows written；單一資料庫 500MB、帳號總容量 5GB。
- 超過免費額度時不自動升級付費方案，服務可能暫停至額度重置。

官方限制：[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) 與 [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)。

維護工作限於依賴更新、migration 驗證、免費額度觀察、sandbox 清理、操作稽核與 E2E。AGV 與任務狀態是 Worker／D1 內的應用層模擬，不包含 MQTT、OPC UA、PLC、WCS 或真實設備網路。此專案不提供 SLA、合規稽核、長期備援、多租戶帳務或真實個資保存。

目前開發環境使用 Node.js 20，因此 Wrangler 固定於相容的 4.85.0。正式依賴執行 `npm audit --omit=dev` 為零項弱點；完整 audit 的開發工具鏈警示須在升級 Node.js 22 與最新版 Wrangler 後重新評估，不應以 `npm audit fix --force` 強制改動主要版本。

## 回復與故障處理

- API 或 D1 異常：保留 GitHub Pages 的 localStorage 版本作為展示備援。
- migration 失敗：不要修改已套用的 SQL，新增下一個修正 migration。
- 遠端資料需重建：僅限此公開試用資料庫，先確認 database binding，再執行明確的 migration 或建立新 D1。
- 部署後失敗：保留上一個 Worker version，使用 Cloudflare deployment rollback 回復。
