'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { CONCEPTS, GROUPS } = require('./config/concepts');
const { scan, details } = require('./pipeline/collect');
const { getImage } = require('./fetch/http');
const os = require('os');
const access = require('./access');

/* Haber görselleri sunucu üzerinden geçer; böylece tuval "kirlenmez" ve PNG/PDF çıktısı alınabilir. */
const images = new Map();
async function image(res, url) {
  let hit = images.get(url);
  if (!hit) {
    try { hit = await getImage(url); }
    catch { res.writeHead(404, { 'cache-control': 'no-store' }); return res.end(); }
    images.set(url, hit);
    let total = 0;
    for (const [k, v] of [...images].reverse()) { total += v.buffer.length; if (total > 120 * 1024 * 1024) images.delete(k); }
  }
  res.writeHead(200, { 'content-type': hit.type, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" });
  res.end(hit.buffer);
}

if (Number(process.versions.node.split('.')[0]) < 18) {
  console.error('Erkun Haber Studio için Node.js 18 ya da üstü gerekir: https://nodejs.org');
  process.exit(1);
}

const PUBLIC = path.join(__dirname, '..', 'public');
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT) || 4173;
const TYPES = { '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 100000) { reject(new Error('İstek çok büyük')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { reject(Object.assign(new Error('Geçersiz istek'), { status: 400 })); } });
    req.on('error', reject);
  });
}

/* Bu bilgisayardan açılan istek mi? (Telefon, tünel ya da internet erişimi giriş kodu ister.) */
function isLocal(req) {
  const ip = req.socket.remoteAddress || '';
  return /^(127\.|::1$|::ffff:127\.)/.test(ip) && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '') && !req.headers['x-forwarded-for'];
}

function lanAddresses() {
  return Object.values(os.networkInterfaces()).flat()
    .filter(a => a && a.family === 'IPv4' && !a.internal)
    .map(a => `http://${a.address}:${PORT}`);
}

const PUBLIC_PATHS = /^\/(giris(\.html)?|js\/giris\.js|css\/giris\.css|vendor\/fonts\/[\w.-]+|manifest\.webmanifest|icons\/[\w.-]+\.png)$/;

async function api(req, res, route) {
  if (req.method === 'GET' && route === '/api/baglanti') {
    const proto = req.headers['x-forwarded-proto'] || 'http';
    return json(res, 200, { url: `${proto}://${req.headers.host}/giris/${access.linkKey()}` });
  }
  if (req.method === 'GET' && route === '/api/telefon') {
    if (!isLocal(req)) return json(res, 403, { error: 'Yalnızca bu bilgisayardan görülebilir' });
    const lan = HOST === '0.0.0.0' || HOST === '::';
    return json(res, 200, { lan, urls: lan ? lanAddresses() : [], code: process.env.EHS_PASSWORD ? null : access.code() });
  }
  if (req.method === 'GET' && route === '/api/concepts') {
    return json(res, 200, { groups: GROUPS, concepts: CONCEPTS.map(({ id, label, group }) => ({ id, label, group })) });
  }
  if (req.method === 'GET' && route === '/api/image') {
    const u = new URL(req.url, 'http://x').searchParams.get('u') || '';
    if (!/^https?:\/\//i.test(u) || u.length > 2000) return json(res, 400, { error: 'Geçersiz adres' });
    return image(res, u);
  }
  if (req.method === 'POST' && (route === '/api/scan' || route === '/api/articles')) {
    if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Geçersiz istek' });
    const body = await readBody(req);
    if (route === '/api/scan') return json(res, 200, await scan(body));
    if (!Array.isArray(body.ids)) return json(res, 400, { error: 'Haber seçilmedi' });
    return json(res, 200, { articles: await details(body.ids.map(String)) });
  }
  return json(res, 404, { error: 'Bulunamadı' });
}

function serveStatic(req, res, route) {
  let file;
  try { file = path.normalize(path.join(PUBLIC, route === '/' ? 'index.html' : decodeURIComponent(route))); }
  catch { file = ''; }
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(404); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Sayfa bulunamadı'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const route = new URL(req.url, 'http://x').pathname;
    res.setHeader('x-frame-options', 'DENY');
    res.setHeader('referrer-policy', 'no-referrer');
    // Şifresiz giriş bağlantısı: /giris/<anahtar>
    const linkMatch = /^\/giris\/([A-Za-z0-9_-]{32})$/.exec(route);
    if (linkMatch) {
      if (!access.linkValid(linkMatch[1])) { res.writeHead(302, { location: '/giris' }); return res.end(); }
      const s = access.session();
      const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      res.writeHead(302, { location: '/', 'set-cookie': `ehs=${s.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${s.maxAge}${secure}`, 'cache-control': 'no-store' });
      return res.end();
    }
    if (!isLocal(req) && !access.valid(req.headers.cookie)) {
      if (req.method === 'POST' && route === '/api/giris') {
        if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Geçersiz istek' });
        const body = await readBody(req);
        const r = access.login(body.kod, req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress);
        if (r.error) return json(res, r.status, { error: r.error });
        const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
        res.setHeader('set-cookie', `ehs=${r.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${r.maxAge}${secure}`);
        return json(res, 200, { ok: true });
      }
      if (route.startsWith('/api/')) return json(res, 401, { error: 'Giriş gerekli' });
      if (!PUBLIC_PATHS.test(route)) { res.writeHead(302, { location: '/giris' }); return res.end(); }
    }
    if (route === '/giris') return serveStatic(req, res, '/giris.html');
    if (route.startsWith('/api/')) return await api(req, res, route);
    serveStatic(req, res, route);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) json(res, err.status || 500, { error: err.status ? err.message : 'İşlem tamamlanamadı' });
  }
});

server.on('error', err => {
  console.error(err.code === 'EADDRINUSE' ? `${PORT} numaralı kapı kullanımda. Studio zaten açık olabilir: http://localhost:${PORT}` : err.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  console.log(`\n  Erkun Haber Studio hazır → http://localhost:${PORT}`);
  if (HOST === '0.0.0.0' || HOST === '::') {
    console.log('\n  Telefondan açmak için (aynı Wi-Fi ağında):');
    for (const u of lanAddresses()) console.log(`    ${u}`);
    if (!process.env.EHS_PASSWORD) console.log(`  Giriş kodu: ${access.code()}`);
  }
  console.log('\n  Kapatmak için bu pencereyi kapatın.\n');
});
