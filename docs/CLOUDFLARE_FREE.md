# Cloudflare 免費方案部署與維護

## 最終架構

```text
Local development / Local E2E
       ↓ 完整品質閘門
master
       ↓ migration + deploy
Cloudflare Worker Production
       ├─ React static assets
       ├─ REST API / Session / RBAC / CSRF
       ├─ Request ID / Security Headers / Audit
       ├─ WMS Inventory / LPN / Location
       └─ Simplified WES Task / AGV Simulation
                    ↓ DB binding
              Cloudflare D1 Production
```

專案只維護一個正式部署環境。功能開發、資料 migration 與 E2E 均先在本機完成，不建立長期 Staging、GitHub Pages 或第二套遠端資料庫。

Worker 同時提供 React 靜態資產與 `/api/*` REST API。正式環境使用 `Api*Repository`；`Local*Repository` 僅供本機前端開發及測試。

## 本機開發與測試

需求：Node.js 20.3 以上。

純前端模式：

```bash
npm install
npm run dev
```

開啟 `http://127.0.0.1:5173/#/login`。資料保存於瀏覽器 `localStorage`。

本機 Worker／D1 全端模式：

```bash
npm run db:migrate:local
npm run dev:cloudflare
```

開啟 `http://127.0.0.1:8787/#/login`。Wrangler 本機 D1 位於 `.wrangler/state`，不納入版本控制。

完整品質閘門：

```bash
npm run lint
npm run typecheck
npm run test:run
npm run test:e2e
npm run test:e2e:cloudflare
npm run build
npm run build:cloudflare
npm run demo:video:check
```

## Production 資源

| 項目 | 名稱 |
|---|---|
| Worker | `flowops-warehouse-demo` |
| D1 | `flowops-warehouse-demo` |
| URL | `https://flowops-warehouse-demo.shawnhong1215.workers.dev` |
| GitHub Environment | `production` |

首次建立 D1：

```bash
npx wrangler login
npx wrangler d1 create flowops-warehouse-demo
```

將輸出的 `database_id` 設定於 `wrangler.jsonc` 的 `DB` binding。Dashboard 操作路徑為：

```text
Cloudflare Dashboard → Storage & Databases → D1 SQL Database
```

官方文件：

- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [Wrangler D1 commands](https://developers.cloudflare.com/d1/wrangler-commands/)
- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

## 正式部署

Production 只接受 `master`：

```bash
npm run db:backup:production
npm run db:migrate:remote
npm run deploy:cloudflare
```

部署完成後檢查：

```powershell
Invoke-RestMethod 'https://flowops-warehouse-demo.shawnhong1215.workers.dev/api/health'
```

回應需包含 `ok: true`、`environment: production`、預期版本、伺服器時間與 Request ID 回應標頭。

`.github/workflows/cloudflare.yml` 只允許從 `master` 手動啟動。Workflow 會先執行本機 unit、component、UI E2E 與 Worker／D1 E2E，再套用正式 migration 及部署 Worker。GitHub repository 的 `production` Environment 需設定：

```text
CLOUDFLARE_API_TOKEN
CLOUDFLARE_ACCOUNT_ID
```

Migration 只向前新增，不修改已套用的 SQL 檔案。

## 公開試用資料規則

- Worker 以 HttpOnly、SameSite=Lax cookie 建立 24 小時匿名 sandbox。
- 登入後另建立 8 小時 HttpOnly session。
- 寫入 API 必須通過 session、CSRF token 與角色權限。
- 登入失敗依 IP 與帳號套用限流。
- 每個 sandbox 的庫存、訂單、流水、異常、LPN、儲位及設備任務互相隔離。
- Cron 定期清除過期 sandbox，外鍵 cascade 同步移除關聯資料。
- Mutation 使用 `Idempotency-Key`，避免相同請求重複過帳。
- 庫存 mutation 使用版本號檢查，舊畫面寫入回傳 `409 Conflict`。
- 自動上架完成前不增加庫存；完成時同步更新 LPN、儲位、庫存、流水、任務及設備狀態。
- 成功寫入保存操作者、角色、Request ID、資源摘要與時間。
- 公開帳號與資料均為虛構情境，不應輸入真實個人或企業資訊。

## 備份與回復

建立正式資料庫匯出：

```bash
npm run db:backup:production
```

備份位於 `backups/*.sql` 且不納入版本控制。回復前應確認目標 database binding 與 SQL 內容；建議建立新的 D1、驗證後再切換 binding，不直接覆蓋現有資料庫。

```bash
npx wrangler d1 create flowops-warehouse-restore
npx wrangler d1 execute flowops-warehouse-restore --remote --file backups/flowops-production.sql
```

Worker 程式回復使用 Cloudflare deployment rollback；資料庫 schema 修正使用新的 migration。

## 免費方案與系統邊界

Workers 與 D1 免費額度可能調整，維護時以 Cloudflare 官方 pricing 頁面及 Dashboard 用量為準。專案不會自動升級付費方案；超過免費額度時服務可能受限。

AGV 與任務狀態是 Worker／D1 的應用層模擬，不包含 MQTT、OPC UA、PLC、WCS、感測器或真實設備網路。此公開專案不提供 SLA、合規稽核、長期備援、多租戶帳務、企業 SSO 或真實個資保存。

目前開發環境使用 Node.js 20，Wrangler 固定於相容版本。依賴升級必須先完成本機完整回歸，不使用 `npm audit fix --force` 強制變更主要版本。
