import { chromium } from 'playwright';
import ffmpegPath from 'ffmpeg-static';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const baseURL = process.env.DEMO_BASE_URL ?? 'http://127.0.0.1:4173';
const outputDir = join(process.cwd(), 'public', 'media');
const outputVideo = join(outputDir, 'warehouse-demo.mp4');
const outputPoster = join(outputDir, 'warehouse-demo-poster.webp');
const workDir = await mkdtemp(join(tmpdir(), 'flowops-video-'));
let server;

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try { const response = await fetch(baseURL); if (response.ok) return; } catch { /* keep waiting */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`無法連線至 ${baseURL}`);
}

async function ensureServer() {
  try { const response = await fetch(baseURL); if (response.ok) return; } catch { /* start below */ }
  const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  server = spawn(command, ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4173'], { stdio: 'ignore', detached: false });
  await waitForServer();
}

async function pause(page, milliseconds = 700) { await page.waitForTimeout(milliseconds); }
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
  await pause(page, 1600);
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
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1, locale: 'zh-TW', recordVideo: { dir: workDir, size: { width: 1440, height: 810 } } });
  const page = await context.newPage();
  await page.goto(`${baseURL}/#/login`); await pause(page, 1200);
  await chapter(page, 'FlowOps 倉儲營運中台', '從營運指標到多品項出貨，45 秒掌握核心流程');
  await page.getByRole('button', { name: '一鍵填入 Demo 帳號' }).click(); await pause(page, 700);
  await page.getByRole('button', { name: '登入工作區' }).click();
  await page.getByRole('heading', { name: '倉儲營運總覽' }).waitFor(); await pause(page, 1200);
  await page.screenshot({ path: join(workDir, 'poster.png') });
  await chapter(page, '即時營運總覽', '六項 KPI 與出入庫、庫存、物流及配送時效圖表');
  await page.getByText('每日出入庫量').hover(); await pause(page, 1900);
  await page.getByRole('link', { name: '建立出貨單' }).click(); await pause(page, 900);
  await chapter(page, '五步驟出貨流程', '清楚分段、即時驗證，草稿自動保存');
  await choose(page, '客戶', 'C-24018・森野生活選物');
  await choose(page, '聯絡人', '林佳穎・0912-345-678');
  await page.getByRole('button', { name: '儲存並繼續' }).click(); await pause(page, 700);
  await chapter(page, '動態商品明細', '自由新增商品列，展示 React Hook Form 欄位陣列');
  await choose(page, '商品 / SKU', 'SKU-A1024・商品 A｜輕量收納箱');
  await page.getByLabel('數量').fill('10'); await pause(page, 500);
  await page.getByRole('button', { name: '新增商品' }).click(); await pause(page, 400);
  await page.getByLabel('商品 / SKU').nth(1).click(); await page.getByRole('option', { name: 'SKU-B0520・商品 B｜模組層架' }).click();
  await page.getByLabel('數量').nth(1).fill('5'); await pause(page, 500);
  await page.getByRole('button', { name: '新增商品' }).click();
  await page.getByLabel('商品 / SKU').nth(2).click(); await page.getByRole('option', { name: 'SKU-C2088・商品 C｜防潮整理袋' }).click();
  await page.getByLabel('數量').nth(2).fill('20'); await pause(page, 1200);
  await page.getByRole('button', { name: '儲存並繼續' }).click(); await pause(page, 700);
  await choose(page, '出貨倉庫', 'WH-N01・北區物流中心');
  await chapter(page, '庫存與履約規則', '送出前重新檢查倉庫可用量與揀貨方式');
  await page.getByRole('button', { name: '儲存並繼續' }).click(); await pause(page, 1000);
  await page.getByRole('button', { name: '儲存並繼續' }).click(); await pause(page, 900);
  await chapter(page, '出貨摘要確認', '一次確認客戶、35 件商品、倉庫、物流與收件資訊');
  await page.getByRole('button', { name: '確認建立出貨單' }).click();
  await page.getByRole('heading', { name: '出貨單建立完成' }).waitFor();
  await chapter(page, '建立完成', '產生出貨單號並同步更新營運總覽');
  await page.getByRole('link', { name: '返回營運總覽' }).click(); await pause(page, 2400);
  await context.close(); await browser.close();

  const rawVideo = join(workDir, (await readdir(workDir)).find((file) => file.endsWith('.webm')));
  const duration = probe(rawVideo);
  const fadeStart = Math.max(0, duration - 0.7).toFixed(2);
  runFfmpeg(['-y', '-i', rawVideo, '-vf', `fade=t=in:st=0:d=0.4,fade=t=out:st=${fadeStart}:d=0.65`, '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', outputVideo]);
  runFfmpeg(['-y', '-i', join(workDir, 'poster.png'), '-c:v', 'libwebp', '-quality', '82', outputPoster]);
  console.log(`已建立 ${outputVideo}（${duration.toFixed(1)} 秒）`);
} finally {
  if (server) server.kill();
  await rm(workDir, { recursive: true, force: true });
}
