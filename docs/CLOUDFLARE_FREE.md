# Cloudflare 免費全端可行性評估

## 建議架構

```text
React Static Assets → 單一 Cloudflare Worker → REST API → D1 Free
```

React 靜態資產與 `/api/*` 使用同一網域，前端保留 repository interfaces，僅將 `Local*Repository` 替換為 `Api*Repository`。D1 保存訂單、庫存、流水及異常；不使用 SSR、R2、Queues、Durable Objects 或付費監控。部署方式可參考 [Cloudflare React 與 Vite 指南](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/)。

公開試用可為每個 session 產生 `sandboxId`，所有資料依 sandbox 隔離，並由每日 Cron 清除過期資料。API 無法使用或免費額度耗盡時，可提供本機 repository 備援模式。

## 免費方案限制

- Workers Free：每日 100,000 requests、每次請求 10ms CPU，詳見 [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)。
- D1 Free：單一資料庫 500MB、帳號總容量 5GB、每日 500 萬 rows read 與 100,000 rows written，詳見 [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) 與 [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)。
- D1 Free Time Travel 保留 7 天，詳見 [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)。
- 超過免費額度時服務可能停止至下一次額度重置，本專案不自動升級付費方案。

## 難度

整體升級難度約為 6/10。部署與 API 串接難度中等，主要風險是庫存更新的冪等性、條件式寫入、D1 migrations，以及公開 sandbox 的資料清理。由於不承擔正式營運，不納入 SLA、正式資安稽核、長期備援與多租戶帳務。

後續維護項目為依賴更新、migration 驗證、免費額度觀察、過期 sandbox 清理與 E2E 測試。
