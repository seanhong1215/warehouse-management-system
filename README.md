<div align="center">

# FlowOps Warehouse OS

**物流／倉儲營運管理系統・React 前端實作**

[![React](https://img.shields.io/badge/React-19-149eca?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Playwright](https://img.shields.io/badge/E2E-Playwright-2ead33?logo=playwright)](https://playwright.dev/)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-222?logo=github)](https://seanhong1215.github.io/warehouse-management-system/)

[**線上系統**](https://seanhong1215.github.io/warehouse-management-system/) · [**36 秒功能導覽**](https://seanhong1215.github.io/warehouse-management-system/media/warehouse-demo.mp4) · [**測試策略**](#測試策略)

<a href="https://seanhong1215.github.io/warehouse-management-system/">
  <img src="./public/media/warehouse-demo-poster.webp" alt="FlowOps 倉儲營運總覽" width="100%" />
</a>

</div>

## 專案定位

FlowOps 是一套物流與倉儲營運管理前端，整合營運指標、資料視覺化、五步驟出貨表單、動態商品明細、跨欄位驗證、草稿恢復及端對端測試，提供完整且可操作的出貨作業流程。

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
- 建單完成後產生單號並同步更新 Dashboard。
- 360px、768px、1440px 響應式後台 UI。
- Vitest、React Testing Library、Playwright E2E 與 GitHub Actions 品質閘門。

## 使用者流程

```text
試用帳號登入
   ↓
營運 Dashboard
   ↓
客戶資訊 → 商品明細 → 倉儲揀貨 → 物流收件 → 確認送出
   ↓
產生出貨單號
   ↓
Dashboard 指標同步更新
```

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
- 庫存不足時阻止進入下一步。
- reload 後恢復草稿。
- 建單成功並更新 Dashboard KPI。
- 360px mobile navigation smoke test。

`master` push 後，GitHub Actions 會重新執行 lint、typecheck、unit/component、E2E 與正式 build；全部通過才部署 Pages。

## 建立功能導覽影片

```bash
npm run demo:video
npm run demo:video:check
```

輸出：

- `public/media/warehouse-demo.mp4`
- `public/media/warehouse-demo-poster.webp`

影片規格為 1440×810、H.264、yuv420p、30–60 秒且低於 10MB。自動化導覽腳本涵蓋登入、Dashboard、三品項動態表單、庫存驗證、建單與 KPI 更新。

外部網站的媒體嵌入方式見 [docs/MEDIA_EMBED.md](./docs/MEDIA_EMBED.md)。

## 全端擴充方向

若系統需要跨裝置資料同步、伺服器端身分驗證、多使用者協作、庫存交易一致性或稽核紀錄，可將 `Local*Repository` 替換為 API implementations，並加入 Cloudflare Worker、D1 migrations、server-side Zod validation 與 HttpOnly sessions。既有 UI、form schemas、query hooks 與 E2E 使用者流程可繼續沿用。

## 授權

[MIT](./LICENSE)・系統採用虛構範例資料，請勿輸入真實個人資訊。
