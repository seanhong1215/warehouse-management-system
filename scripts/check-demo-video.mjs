import ffmpegPath from 'ffmpeg-static';
import { stat } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const path = join(process.cwd(), 'public', 'media', 'warehouse-demo.mp4');
const info = await stat(path);
const result = spawnSync(ffmpegPath, ['-i', path], { encoding: 'utf8' });
const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;
const durationMatch = output.match(/Duration: (\d{2}):(\d{2}):(\d{2}\.\d{2})/);
const videoMatch = output.match(/Video: h264[^\n]*, yuv420p[^\n]*, (\d{3,4})x(\d{3,4})/);
if (!durationMatch || !videoMatch) throw new Error('影片必須為 H.264 / yuv420p，且需包含可讀取的長度與尺寸。');
const duration = Number(durationMatch[1]) * 3600 + Number(durationMatch[2]) * 60 + Number(durationMatch[3]);
const [, width, height] = videoMatch;
if (duration < 30 || duration > 60) throw new Error(`影片長度 ${duration} 秒不在 30–60 秒內。`);
if (width !== '1440' || height !== '810') throw new Error(`影片尺寸 ${width}x${height}，預期為 1440x810。`);
if (info.size > 10 * 1024 * 1024) throw new Error(`影片大小 ${(info.size / 1024 / 1024).toFixed(2)}MB 超過 10MB。`);
console.log(`影片檢查通過：${duration.toFixed(1)} 秒・${width}x${height}・${(info.size / 1024 / 1024).toFixed(2)}MB・H.264`);
