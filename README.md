<div align="center">

# FlowOps Warehouse OS

**物流／倉儲營運管理系統・React 前端作品**

[![React](https://img.shields.io/badge/React-19-149eca?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Playwright](https://img.shields.io/badge/E2E-Playwright-2ead33?logo=playwright)](https://playwright.dev/)
[![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-222?logo=github)](https://seanhong1215.github.io/warehouse-management-system/)

[**開啟 Live Demo**](https://seanhong1215.github.io/warehouse-management-system/) · [**觀看 36 秒 MP4**](https://seanhong1215.github.io/warehouse-management-system/media/warehouse-demo.mp4) · [**測試策略**](#測試策略)

<a href="https://seanhong1215.github.io/warehouse-management-system/">
  <img src="./public/media/warehouse-demo-poster.webp" alt="FlowOps 倉儲營運總覽" width="100%" />
</a>

</div>

## 專案定位

FlowOps 是一個以面試展示為目的的倉儲營運中台。第一版聚焦前端工程完整度，將 Dashboard、資料視覺化、五步驟大型表單、動態商品明細、跨欄位驗證、草稿恢復與端對端測試整合成一條可操作的出貨流程。

目前資料由 fixtures 與 `localStorage` 提供，不會傳送或保存真實個資。資料存取已隔離於 repository interfaces，未來可替換為 Cloudflare Worker＋D1，而不需要重寫頁面。

### Demo 帳號

登入頁點擊「一鍵填入 Demo 帳號」即可進入：

```text
帳號：demo@flowops.tw
密碼：FlowOps2026!
```

> 這是 Front-end Demo Authentication，不代表已實作真正的伺服器驗證。

## 面試展示重點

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
Demo 登入
   ↓
營運 Dashboard
   ↓
客戶資訊 → 商品明細 → 倉儲揀貨 → 物流收件 → 確認送出
   ↓
產生出貨單號
   ↓
Dashboard 指標同步更新
```

建立出貨單時可使用規劃中的展示資料：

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
Local Repositories（目前）
       ↓
fixtures + versioned localStorage

未來：Local Repositories → API Repositories → Cloudflare Worker + D1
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

- Demo 登入與 Dashboard 載入。
- 建立 A × 10、B × 5、C × 20 三品項出貨單。
- 庫存不足時阻止進入下一步。
- reload 後恢復草稿。
- 建單成功並更新 Dashboard KPI。
- 360px mobile navigation smoke test。

`master` push 後，GitHub Actions 會重新執行 lint、typecheck、unit/component、E2E 與正式 build；全部通過才部署 Pages。

## 重建展示影片

```bash
npm run demo:video
npm run demo:video:check
```

輸出：

- `public/media/warehouse-demo.mp4`
- `public/media/warehouse-demo-poster.webp`

正式影片規格為 1440×810、H.264、yuv420p、30–60 秒、低於 10MB。固定展示腳本會完成登入、Dashboard、三品項動態表單、庫存驗證、建單與 KPI 更新。

個人網站 Cover 嵌入方式見 [docs/PORTFOLIO_EMBED.md](./docs/PORTFOLIO_EMBED.md)。

## 後續全端升級

出現跨裝置保存、真正登入、多使用者、庫存交易或稽核需求時，將 `Local*Repository` 替換為 API implementations，並新增 Cloudflare Worker、D1 migration、server-side Zod validation 與 HttpOnly session。UI、form schema、query hooks 與 E2E 使用者流程可繼續沿用。

## 授權

[MIT](./LICENSE)・僅使用虛構展示資料，請勿輸入真實個資。
