<div align="center">

# FlowOps Warehouse OS

**物流／倉儲營運管理系統・React 前端實作**

[![React](https://img.shields.io/badge/React-19-149eca?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Playwright](https://img.shields.io/badge/E2E-Playwright-2ead33?logo=playwright)](https://playwright.dev/)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-222?logo=github)](https://seanhong1215.github.io/warehouse-management-system/)

[**線上系統**](https://seanhong1215.github.io/warehouse-management-system/) · [**41 秒功能導覽**](https://seanhong1215.github.io/warehouse-management-system/media/warehouse-demo.mp4) · [**測試策略**](#測試策略)

<a href="https://seanhong1215.github.io/warehouse-management-system/">
  <img src="./public/media/warehouse-demo-poster.webp" alt="FlowOps 倉儲營運總覽" width="100%" />
</a>

</div>

## 版本定位與功能範圍

分支：`feature/v2-warehouse-flow`

此分支保存完整倉儲作業流程的前端基線，適合檢視大型動態表單、庫存、訂單與異常之間的資料互動，不依賴遠端服務即可在本機操作。

主要功能：

- 五步驟動態出貨表單、商品明細增刪、欄位連動與草稿保存。
- 入庫、盤點、庫間調撥、庫存流水與低庫存判斷。
- 訂單配置、揀貨、出貨、配送、取消及退貨狀態流程。
- 缺貨自動建立異常、補貨後重新配置及案件結案。
- Dashboard 指標隨庫存、訂單與異常操作更新。
- fixtures、版本化 `localStorage`、unit/component 與 Playwright E2E。

版本邊界：此階段不包含 Cloudflare Worker、D1、伺服器登入／RBAC、操作稽核、LPN、儲位任務或 AGV 模擬。相關能力分別由後續功能分支保存。

## 專案定位

FlowOps 是一套物流與倉儲營運管理前端，整合入庫、庫存、訂單配置、揀貨出貨、配送、退貨、異常追蹤與營運指標，提供可完整操作且資料互相連動的倉儲流程。

現行版本以 fixtures 與 `localStorage` 提供範例資料，不會將使用者輸入傳送至外部服務。資料存取由 repository interfaces 隔離，可在保留既有頁面與互動邏輯的情況下改接 Cloudflare Worker＋D1。

### 試用帳號

登入頁提供預填試用帳號功能，亦可使用下列資訊登入：

```text
帳號：demo@flowops.tw
密碼：FlowOps2026!
```

> 試用登入由瀏覽器端模擬，未包含伺服器端身分驗證與權限控管，不適用於正式環境。

## 核心功能

- 六項營運 KPI 與六組 Recharts 圖表。
- React Hook Form `useFieldArray` 動態新增／刪除多筆商品。
- Zod schema 驗證必填、數量、重複商品、手機、地址與庫存規則。
- 客戶、聯絡人、預設地址、倉庫及物流欄位連動。
- 草稿自動保存，重新整理後恢復目前步驟與內容。
- 帳面量、保留量、可用量與不可變更的庫存流水。
- 入庫、庫間調撥、盤點及退貨處置。
- 訂單待補貨、待揀貨、揀貨中、待出貨、配送中及完成狀態。
- 缺貨自動建立異常，補貨後重新配置並結案。
- 訂單取消釋放保留量；良品退貨回補庫存。
- 各項作業同步更新 Dashboard。
- 360px、768px、1440px 響應式後台 UI。
- Vitest、React Testing Library、Playwright E2E 與 GitHub Actions 品質閘門。

## 使用者流程

```text
入庫：入庫過帳 → 可用庫存 → 庫存流水 → Dashboard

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
| Data | TanStack Query、Repository Pattern、fixtures、localStorage |
| Routing | React Router HashRouter |
| Test | Vitest、React Testing Library、Playwright |
| Delivery | GitHub Actions、GitHub Pages |
| Media | Playwright recording、ffmpeg-static、H.264 |

```text
Pages / Components
       ↓
TanStack Query + React Hook Form
       ↓
Repository Interfaces
       ↓
Local Repositories（預設實作）
       ↓
fixtures + versioned localStorage

擴充：Local Repositories → API Repositories → Cloudflare Worker + D1
```

## 本機啟動

需求：Node.js 20+。

```bash
npm install
npm run dev
```

開啟 `http://127.0.0.1:5173/#/login`。

## 測試策略

```bash
npm run lint              # ESLint
npm run typecheck         # TypeScript
npm run test:run          # Unit + component
npm run test:e2e          # Playwright Chromium
npm run build             # Production build
npm run preview:smoke     # GitHub Pages 子路徑 production smoke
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

`master` push 後，GitHub Actions 會重新執行 lint、typecheck、unit/component、E2E 與正式 build；全部通過才部署 Pages。

## 建立功能導覽影片

```bash
npm run demo:video
npm run demo:video:check
```

輸出：

- `public/media/warehouse-demo.mp4`
- `public/media/warehouse-demo-poster.webp`

影片規格為 1440×810、H.264、yuv420p、30–60 秒且低於 10MB。現有影片涵蓋 Dashboard、庫存入庫與流水、動態訂單表單、缺貨配置、訂單中心及異常追蹤。

外部網站的媒體嵌入方式見 [docs/MEDIA_EMBED.md](./docs/MEDIA_EMBED.md)。

## 全端擴充方向

後續可將 `Local*Repository` 替換為 Cloudflare Worker API implementations，並以 D1 保存訂單、庫存、流水及異常資料。此升級定位為免費公開展示環境，不承擔正式營運或 SLA；詳細方案見 [Cloudflare 免費全端評估](./docs/CLOUDFLARE_FREE.md)。

## 授權

[MIT](./LICENSE)・系統採用虛構範例資料，請勿輸入真實個人資訊。
