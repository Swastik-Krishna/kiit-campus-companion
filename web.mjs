import { createServer } from 'node:http';
import { readFileSync, createReadStream, statSync } from 'node:fs';
import { resolve, sep, extname } from 'node:path';
import { campusServer } from './server.mjs';

const root = resolve('dist');
statSync(root + '/index.html');
const api = campusServer(process.env.FIREBASE_PROJECT_ID, process.env.WEB_ORIGIN || process.env.RENDER_EXTERNAL_URL);
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.png':'image/png', '.ttf':'font/ttf', '.json':'application/json' };

createServer((req, res) => {
  if (req.url === '/api/campus') return api.emit('request', req, res);
  if (req.url === '/healthz') return res.writeHead(200, {'Content-Type':'application/json'}).end('{"ok":true}');
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const base = resolve(root, '.' + pathname);
    for (const file of [base, base + '.html', base + '/index.html']) {
      if (!file.startsWith(root + sep) || !statSync(file, {throwIfNoEntry:false})?.isFile()) continue;
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Cache-Control','no-cache');
      if (req.method === 'HEAD') return res.end();
      return createReadStream(file).on('error', () => res.destroy()).pipe(res);
    }
    res.writeHead(404, {'Content-Type':'text/html'}).end(readFileSync(root + '/+not-found.html'));
  } catch {
    res.writeHead(400).end();
  }
}).listen(Number(process.env.PORT || 4173), '0.0.0.0');
