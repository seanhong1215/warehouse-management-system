<div align="center">

# FlowOps Warehouse OS

**物流／倉儲營運管理系統・Cloudflare 全端營運模擬**

[![React](https://img.shields.io/badge/React-19-149eca?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Playwright](https://img.shields.io/badge/E2E-Playwright-2ead33?logo=playwright)](https://playwright.dev/)
[![Cloudflare](https://img.shields.io/badge/Full--stack-Workers%20%2B%20D1-f38020?logo=cloudflare)](./docs/CLOUDFLARE_FREE.md)

[**Production**](https://flowops-warehouse-demo.shawnhong1215.workers.dev/) · [**37 秒功能導覽**](https://flowops-warehouse-demo.shawnhong1215.workers.dev/media/warehouse-demo.mp4)

<a href="https://flowops-warehouse-demo.shawnhong1215.workers.dev/">
  <img src="./public/media/warehouse-demo-poster.webp" alt="FlowOps 倉儲營運總覽" width="100%" />
</a>

</div>

## 版本與分支導覽

`master` 為四個階段功能收斂後的 v1.0.0 正式版；下列功能分支保留各階段的程式與文件，可切換比較架構演進或從指定階段建立實驗分支。

| 分支 | 用途 | 主要功能 | 不包含／下一階段 |
|---|---|---|---|
| [`feature/v2-warehouse-flow`](https://github.com/seanhong1215/warehouse-management-system/tree/feature/v2-warehouse-flow) | 完整倉儲流程前端基線 | 動態出貨表單、庫存、訂單、退貨、異常、Dashboard、localStorage | Worker、D1、伺服器權限、自動化設備 |
| [`feature/cloudflare-fullstack`](https://github.com/seanhong1215/warehouse-management-system/tree/feature/cloudflare-fullstack) | 第一個 Cloudflare 全端版本 | Worker REST API、D1、Repository 切換、匿名 sandbox、冪等寫入 | 完整 session／RBAC、安全稽核、自動化設備 |
| [`feature/production-simulation`](https://github.com/seanhong1215/warehouse-management-system/tree/feature/production-simulation) | 正式營運控制情境 | 伺服器 session、四角色 RBAC、CSRF、限流、Request ID、稽核、庫存版本控制 | LPN、儲位、WES／AGV 任務 |
| [`feature/automated-wms-simulation`](https://github.com/seanhong1215/warehouse-management-system/tree/feature/automated-wms-simulation) | 自動化倉儲功能基線 | LPN、儲位容量、上架任務、AGV 指派／故障／復原，以及前三階段全部能力 | 真實 PLC、WCS、感測器與設備控制 |
| `master` | v1.0.0 正式整合版 | 四個階段全部功能、37 秒整合影片、Local 測試與單一 Cloudflare Production | 免費公開沙盒，不承擔企業 SLA |

分支使用原則：

- 一般新功能從最新 `master` 建立新的 `feature/*` 分支。
- 若要研究或維護舊階段，從對應保留分支再建立新分支，不直接改寫階段基線。
- 四條版本分支持續保留；未經明確確認不刪除。
- 歷史分支文件記錄該階段當時的架構，當時使用的遠端測試資源不保證持續存在。

## 專案定位

FlowOps 是一套物流與倉儲營運管理全端系統，整合收貨、LPN、儲位、自動上架任務、庫存、訂單配置、揀貨出貨、配送、退貨、異常追蹤與營運指標，提供可完整操作且資料互相連動的倉儲流程。

專案採單一正式部署：Cloudflare Worker 同時提供 React 靜態資產與 REST API，D1 保存營運資料。本機開發可使用 fixtures 與版本化 `localStorage`，或以 Wrangler 啟動 Worker／D1 全端模式；兩種本機模式共用 Repository interfaces 與相同 React 頁面。

Cloudflare 模式由 Worker 驗證帳號與角色，使用 HttpOnly session cookie、CSRF token 與 24 小時資料 sandbox。各訪客的庫存、訂單、流水、異常及稽核資料互相隔離；公開帳號僅供流程模擬，不應輸入真實個人資料。

### 試用帳號

登入頁提供預填試用帳號功能，亦可使用下列資訊登入：

| 角色 | 帳號 | 密碼 | 主要權限 |
|---|---|---|---|
| 管理員 | `demo@flowops.tw` | `FlowOps2026!` | 全部操作、重置與稽核 |
| 庫存人員 | `inventory@flowops.tw` | `Stock2026!` | 收貨、AGV 任務、入庫、盤點、調撥與訂單作業推進 |
| 訂單人員 | `orders@flowops.tw` | `Orders2026!` | 建立訂單、訂單推進與異常處理 |
| 主管唯讀 | `viewer@flowops.tw` | `View2026!` | 營運資料、系統狀態與稽核檢視 |

## 核心功能

- 六項營運 KPI 與六組 Recharts 圖表。
- React Hook Form `useFieldArray` 動態新增／刪除多筆商品。
- Zod schema 驗證必填、數量、重複商品、手機、地址與庫存規則。
- 客戶、聯絡人、預設地址、倉庫及物流欄位連動。
- 草稿自動保存，重新整理後恢復目前步驟與內容。
- 帳面量、保留量、可用量與不可變更的庫存流水。
- 入庫、庫間調撥、盤點及退貨處置。
- 收貨建立 LPN、儲位容量管理與自動上架任務佇列。
- AGV 指派、搬運、完成、故障及復原重新排隊模擬。
- 自動上架完成後同步更新庫存、流水、待補貨訂單與 Dashboard。
- 訂單待補貨、待揀貨、揀貨中、待出貨、配送中及完成狀態。
- 缺貨自動建立異常，補貨後重新配置並結案。
- 訂單取消釋放保留量；良品退貨回補庫存。
- 各項作業同步更新 Dashboard。
- Worker 伺服器 session、四角色 RBAC、CSRF 與登入限流。
- Request ID、安全回應標頭、操作稽核與系統健康狀態。
- 庫存版本控制，過期畫面不可覆寫較新的庫存結果。
- Local 測試環境與 Cloudflare Production 單一正式環境。
- 360px、768px、1440px 響應式後台 UI。
- Vitest、React Testing Library、Playwright E2E 與 GitHub Actions 品質閘門。

## 使用者流程

```text
入庫：入庫過帳 → 可用庫存 → 庫存流水 → Dashboard

自動上架：收貨 → 建立 LPN → 等待指派 → AGV 搬運
        → 儲位上架 → 庫存入帳／流水 → Dashboard

出貨：客戶 → 出貨訂單 → 配置／保留 → 揀貨
     → 待出貨 → 配送 → 完成 → Dashboard

缺貨：待補貨 → 缺貨異常 → 入庫補貨 → 自動配置 → 待揀貨

售後：出貨前取消／完成後退貨 → 庫存與流水同步更新
```

完整狀態與例外流程見 [使用者流程](./docs/USER_FLOWS.md)，功能驗收步驟見 [本機驗收清單](./docs/ACCEPTANCE.md)。

建立出貨單時可使用下列範例資料：

```text
商品 A × 10
商品 B × 5
商品 C × 20
```

## 技術架構

| 類別 | 技術 |
|---|---|
| Framework | React 19、TypeScript、Vite |
| UI | MUI、Emotion、Recharts |
| Form | React Hook Form、Zod |
| Data | TanStack Query、Repository Pattern、localStorage、Cloudflare D1 |
| API | Cloudflare Worker REST API、session、RBAC、CSRF、rate limit、冪等 mutation |
| Routing | React Router HashRouter |
| Test | Vitest、React Testing Library、Playwright |
| Delivery | GitHub Actions、Cloudflare Workers Production |
| Media | Playwright recording、ffmpeg-static、H.264 |

```text
Pages / Components
       ↓
TanStack Query + React Hook Form
       ↓
Repository Interfaces
       ↓
Repository Provider
       ├─ Local Repositories → fixtures + versioned localStorage
       └─ API Repositories → Worker Auth / RBAC / Audit → D1 migrations
```

## 本機啟動

需求：Node.js 20+。

```bash
npm install
npm run dev
```

開啟 `http://127.0.0.1:5173/#/login`。

### 本機 Cloudflare 全端模式

```bash
npm run db:migrate:local
npm run dev:cloudflare
```

開啟 `http://127.0.0.1:8787/#/login`。此模式使用 Wrangler 本機 Worker runtime 與持久化 D1，操作方式與遠端 `workers.dev` 版本相同。

## 測試策略

```bash
npm run lint              # ESLint
npm run typecheck         # TypeScript
npm run test:run          # Unit + component
npm run test:e2e          # Playwright Chromium
npm run test:e2e:cloudflare # Worker + D1 全端 E2E
npm run build             # Production build
npm run demo:video:check  # MP4 codec / duration / dimensions / size
```

主要 E2E 覆蓋：

- 試用帳號登入與 Dashboard 載入。
- 建立 A × 10、B × 5、C × 20 三品項出貨單。
- 入庫過帳後更新可用庫存與流水。
- 建單後保留庫存，完成揀貨、出貨與配送。
- 缺貨訂單建立異常，補貨後自動配置並結案。
- reload 後恢復草稿。
- 360px mobile navigation smoke test。
- 360px 庫存詳情標題與異動表格無頁面橫向溢出。
- 匿名 sandbox 資料隔離與 mutation 冪等重送。
- 伺服器 session、CSRF、角色拒絕與登出失效。
- Request ID、安全標頭、操作稽核與系統狀態。
- 庫存 optimistic locking 與 stale version 409。
- 主管唯讀角色的導覽與寫入入口限制。
- 收貨建立 LPN、AGV 任務狀態推進與儲位容量更新。
- AGV 故障阻擋、設備復原與任務重新排隊。
- 自動上架完成前庫存不變，完成後建立入庫流水並同步入帳。

正式版本只由 `master` 部署。GitHub Actions 在 Production 部署前執行 lint、typecheck、unit/component、本機 E2E 與本機 Worker／D1 E2E；全部通過後才套用 D1 migration 並部署 Cloudflare Worker。

## 建立功能導覽影片

```bash
npm run demo:video
npm run demo:video:check
```

輸出：

- `public/media/warehouse-demo.mp4`
- `public/media/warehouse-demo-poster.webp`

影片規格為 1440×810、H.264、yuv420p、30–60 秒且低於 10MB。37 秒整合版涵蓋 Dashboard、LPN／AGV 自動上架、庫存流水、動態訂單表單、缺貨配置、訂單中心、異常追蹤與全端系統狀態。

外部網站的媒體嵌入方式見 [docs/MEDIA_EMBED.md](./docs/MEDIA_EMBED.md)。

## 營運模擬範圍

Production 使用 `Api*Repository`、Worker API 與 D1 保存 session、訂單、庫存、流水、異常、LPN、儲位、設備任務及稽核資料；`Local*Repository` 僅供本機開發與測試。此版本可模擬正式營運的身分、權限、資料一致性、部署與回復流程，也能呈現 WMS 與簡化 WES 的任務互動；AGV 回報為應用層狀態模擬，不會控制真實 PLC、WCS、輸送線或搬運設備。專案仍是免費公開沙盒，不承擔 SLA、真實個資、企業 SSO、設備整合或災難復原承諾。完整建立、部署及維護方式見 [Cloudflare 免費全端操作](./docs/CLOUDFLARE_FREE.md)。

## 授權

[MIT](./LICENSE)・系統採用虛構範例資料，請勿輸入真實個人資訊。
