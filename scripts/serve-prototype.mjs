// One command to run the reference prototype: npm run prototype, then open http://localhost:8123
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = join(import.meta.dirname, '..', 'prototype', 'site');
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain; charset=utf-8' };
const port = Number(process.env.PORT || 8123);
http.createServer(async (req, res) => {
  const path = normalize(decodeURIComponent((req.url || '/').split('?')[0] || '/')).replace(/^([/\\])+/, '');
  const file = join(root, path === '' || path === '.' ? 'index.html' : path);
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  try { const body = await readFile(file); res.writeHead(200, { 'Content-Type': type[extname(file)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, () => console.log(`Prototype: http://localhost:${port}`));
