import { chromium } from 'playwright';
import ffmpegPath from 'ffmpeg-static';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const baseURL = process.env.DEMO_BASE_URL ?? 'http://127.0.0.1:8787';
const outputDir = join(process.cwd(), 'public', 'media');
const outputVideo = join(outputDir, 'warehouse-demo.mp4');
const outputPoster = join(outputDir, 'warehouse-demo-poster.webp');
const outputGif = join(outputDir, 'warehouse-demo.gif');
const workDir = await mkdtemp(join(tmpdir(), 'flowops-video-'));
let server;
let browser;
let context;

async function waitForServer() {
  for (let attempt = 0; attempt < 180; attempt += 1) {
    try { const response = await fetch(baseURL); if (response.ok) return; } catch { /* keep waiting */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`無法連線至 ${baseURL}`);
}

async function ensureServer() {
  try { const response = await fetch(baseURL); if (response.ok) return; } catch { /* start below */ }
  const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  server = spawn(command, ['run', 'dev:cloudflare'], {
    stdio: 'ignore',
    detached: false,
    shell: process.platform === 'win32',
  });
  await waitForServer();
}

async function pause(page, milliseconds = 450) { await page.waitForTimeout(milliseconds); }
async function chapter(page, title, description) {
  await page.evaluate(({ title, description }) => {
    document.querySelector('[data-video-chapter]')?.remove();
    const element = document.createElement('div');
    element.dataset.videoChapter = 'true';
    element.innerHTML = `<strong>${title}</strong><span>${description}</span>`;
    Object.assign(element.style, { position: 'fixed', left: '32px', bottom: '30px', zIndex: '99999', display: 'flex', flexDirection: 'column', gap: '5px', padding: '14px 18px', borderRadius: '12px', background: 'rgba(8,21,36,.9)', color: '#fff', font: '14px Inter, sans-serif', boxShadow: '0 12px 35px rgba(0,0,0,.25)', backdropFilter: 'blur(10px)' });
    element.querySelector('strong').style.fontSize = '17px';
    element.querySelector('span').style.color = '#9fb4c8';
    document.body.appendChild(element);
  }, { title, description });
  await pause(page, 1100);
  await page.evaluate(() => document.querySelector('[data-video-chapter]')?.remove());
}

async function choose(page, label, option) {
  await page.getByLabel(label, { exact: true }).click(); await pause(page, 350);
  await page.getByRole('option', { name: option }).click(); await pause(page, 550);
}

function probe(path) {
  const result = spawnSync(ffmpegPath, ['-i', path], { encoding: 'utf8' });
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
  const match = output.match(/Duration: (\d{2}):(\d{2}):(\d{2}\.\d{2})/);
  if (!match) throw new Error(`無法讀取影片長度：${output.slice(-800)}`);
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

function runFfmpeg(args) {
  const result = spawnSync(ffmpegPath, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.status !== 0) throw new Error(result.stderr?.slice(-2000) ?? 'FFmpeg 轉檔失敗');
}

try {
  await ensureServer(); await mkdir(outputDir, { recursive: true });
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1, locale: 'zh-TW', recordVideo: { dir: workDir, size: { width: 1440, height: 810 } } });
  const page = await context.newPage();
  await page.goto(`${baseURL}/#/login`); await pause(page, 500);
  await chapter(page, 'FlowOps Warehouse OS', '整合 WMS、簡化 WES 與倉儲履約流程');
  await page.getByRole('button', { name: '填入試用帳號' }).click(); await pause(page, 400);
  await page.getByRole('button', { name: '登入工作區' }).click();
  await page.getByRole('heading', { name: '倉儲營運總覽' }).waitFor(); await pause(page, 500);
  await page.screenshot({ path: join(workDir, 'poster.png') });
  await chapter(page, '營運總覽', '庫存、訂單、配送與異常指標即時彙整');

  await page.getByRole('link', { name: '自動化作業' }).click(); await pause(page);
  await chapter(page, '自動化收貨與上架', '收貨建立 LPN，並由 WES 任務驅動 AGV 搬運');
  await page.getByRole('button', { name: '建立收貨任務' }).click(); await pause(page, 250);
  await choose(page, '商品 / SKU', 'SKU-A1024・商品 A｜輕量收納箱');
  await choose(page, '目標儲位', 'WH-N01-A-01・可用 120');
  await page.getByLabel('收貨數量').fill('5');
  await page.getByRole('button', { name: '確認收貨並建立任務' }).click();
  await page.getByTestId('task-queued').waitFor();
  await chapter(page, 'LPN 與任務佇列', '貨物先停留收貨月台，完成上架後才寫入庫存');
  await page.getByRole('button', { name: '指派 AGV' }).click(); await page.getByTestId('task-assigned').waitFor();
  await page.getByRole('button', { name: '開始搬運' }).click(); await page.getByTestId('task-in_progress').waitFor();
  await page.getByRole('button', { name: '完成上架' }).click(); await page.getByTestId('task-completed').waitFor();
  await chapter(page, 'AGV 任務完成', '儲位容量、LPN、庫存流水與 Dashboard 同步更新');

  await page.getByRole('link', { name: '庫存管理' }).click(); await pause(page);
  await chapter(page, '庫存與流水', '追蹤帳面量、保留量、可用量及每筆自動上架紀錄');
  const inventoryRow = page.getByRole('row').filter({ hasText: 'SKU-A1024' }).first();
  await inventoryRow.getByRole('link', { name: '查看流水' }).click(); await pause(page);
  await chapter(page, '可追溯庫存', '任務編號、異動原因與結存數量完整保留');

  await page.getByRole('link', { name: '建立出貨單' }).click(); await pause(page);
  await chapter(page, '大型動態表單', '五步驟處理客戶、商品、倉儲、物流與確認資訊');
  await choose(page, '客戶', 'C-24018・森野生活選物');
  await choose(page, '聯絡人', '林佳穎・0912-345-678');
  await page.getByRole('button', { name: '儲存並繼續' }).click(); await pause(page, 250);
  await choose(page, '商品 / SKU', 'SKU-A1024・商品 A｜輕量收納箱');
  await page.getByLabel('數量').fill('24');
  await page.getByRole('button', { name: '儲存並繼續' }).click(); await pause(page, 250);
  await choose(page, '出貨倉庫', 'WH-N01・北區物流中心');
  await page.getByRole('button', { name: '儲存並繼續' }).click(); await pause(page, 250);
  await page.getByRole('button', { name: '儲存並繼續' }).click(); await pause(page, 250);
  await chapter(page, '訂單確認', '送出前集中檢查商品、庫存、倉庫與配送資訊');
  await page.getByRole('button', { name: '確認建立出貨單' }).click();
  await page.getByRole('heading', { name: '出貨訂單建立完成' }).waitFor();
  await chapter(page, '庫存配置與異常', '庫存不足時轉為待補貨，並自動建立關聯案件');
  await page.getByRole('link', { name: '查看訂單詳情' }).click(); await pause(page);
  await chapter(page, '訂單履約中心', '依序追蹤配置、揀貨、出貨、配送與完成狀態');
  await page.getByRole('link', { name: '異常追蹤' }).click(); await pause(page);
  await chapter(page, '異常追蹤', '缺貨、配送與退貨案件均保留負責人及處理結果');
  await page.getByRole('link', { name: '系統狀態' }).click(); await pause(page);
  await chapter(page, '全端營運控制', 'Worker、D1、角色權限、稽核與 Request ID 共同守護作業');
  await page.getByRole('link', { name: '營運總覽' }).click(); await pause(page, 650);
  await chapter(page, '完整資料閉環', '收貨、庫存、訂單、履約與異常回寫同一營運視圖');
  await context.close(); context = undefined;
  await browser.close(); browser = undefined;

  const rawVideo = join(workDir, (await readdir(workDir)).find((file) => file.endsWith('.webm')));
  const duration = probe(rawVideo);
  const fadeStart = Math.max(0, duration - 0.7).toFixed(2);
  runFfmpeg(['-y', '-i', rawVideo, '-vf', `fade=t=in:st=0:d=0.4,fade=t=out:st=${fadeStart}:d=0.65`, '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', outputVideo]);
  runFfmpeg(['-y', '-i', join(workDir, 'poster.png'), '-c:v', 'libwebp', '-quality', '82', outputPoster]);
  runFfmpeg(['-y', '-ss', '0.5', '-i', outputVideo, '-filter_complex', 'fps=8,scale=960:-2:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=128:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle', '-loop', '0', outputGif]);
  console.log(`已建立 ${outputVideo} 與 README GIF（${duration.toFixed(1)} 秒）`);
} finally {
  await context?.close().catch(() => undefined);
  await browser?.close().catch(() => undefined);
  if (server) server.kill();
  await rm(workDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
