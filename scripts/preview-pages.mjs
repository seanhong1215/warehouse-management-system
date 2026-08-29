import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const host = '127.0.0.1';
const port = 4180;
const prefix = '/warehouse-management-system/';
const dist = resolve(process.cwd(), 'dist');
const mime = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', `http://${host}`).pathname);
    if (!pathname.startsWith(prefix)) { response.writeHead(404).end('Not found'); return; }
    const relative = pathname.slice(prefix.length) || 'index.html';
    let target = resolve(dist, relative);
    if (target !== dist && !target.startsWith(`${dist}${sep}`)) { response.writeHead(403).end('Forbidden'); return; }
    try { if (!(await stat(target)).isFile()) target = resolve(dist, 'index.html'); }
    catch { target = resolve(dist, 'index.html'); }
    const content = await readFile(target);
    response.writeHead(200, { 'Content-Type': mime[extname(target)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(content);
  } catch (error) {
    response.writeHead(500).end(error instanceof Error ? error.message : 'Server error');
  }
});

server.listen(port, host, () => console.log(`Pages preview: http://${host}:${port}${prefix}`));

