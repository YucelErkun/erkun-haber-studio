'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { start } = require('./fixtures');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ehs-'));
let fx, collect;

test.before(async () => {
  fx = await start();
  fs.writeFileSync(path.join(tmp, 'kaynaklar.json'), JSON.stringify(fx.sources));
  Object.assign(process.env, { EHS_SOURCES: path.join(tmp, 'kaynaklar.json'), EHS_DATA: tmp, EHS_ALLOW_LOCAL: '1' });
  collect = require('../server/pipeline/collect');
});
test.after(() => { fx.server.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

test('benzer haberler birleşir ve en yaygın haber öne geçer', async () => {
  const r = await collect.scan({ concept: 'genel', hours: 48 });
  assert.equal(r.items[0].coverage, 3);
  assert.match(r.items[0].title, /metro/i);
  assert.doesNotMatch(r.items[0].title, /son dakika/i);
  assert.ok(r.items[0].popularity > r.items[1].popularity);
  assert.ok(!r.items.some(i => /burç/i.test(i.title)), 'yem içerik elenmeli');
  assert.equal(r.stats.feedsOk, 3);
  assert.equal(r.stats.failed.length, 1);
});

test('haber görselleri akıştan ve sayfadan toplanır', async () => {
  const r = await collect.scan({ concept: 'genel', hours: 48 });
  const metro = r.items[0];
  assert.ok(metro.images.length >= 1 && metro.images[0].url.includes('/foto/'));
  const [a] = await collect.details([metro.id]);
  assert.ok(a.images.some(i => i.url.includes('/foto/og-')));
  const { getImage } = require('../server/fetch/http');
  const img = await getImage(metro.images[0].url);
  assert.equal(img.type, 'image/png');
  await assert.rejects(getImage(fx.base + '/haber/metro-a'), /Görsel değil/);
});

test('konsept filtresi', async () => {
  const ankara = await collect.scan({ concept: 'ankara' });
  assert.equal(ankara.items.length, 1);
  const finans = await collect.scan({ concept: 'finans' });
  assert.ok(finans.items.every(i => /merkez|faiz/i.test(i.title)));
  const spor = await collect.scan({ concept: 'spor' });
  assert.equal(spor.items.length, 1);
});

test('tam metin menü ve çağrı satırları olmadan çıkarılır', async () => {
  const r = await collect.scan({ concept: 'ankara' });
  const [a] = await collect.details([r.items[0].id]);
  assert.equal(a.paragraphs.length, 10);
  assert.ok(!a.paragraphs.join(' ').match(/Menü|abone/));
});

test('Türkçe tarih ve bülten aralıkları', () => {
  const { parseDate } = require('../server/fetch/feed');
  assert.equal(parseDate('04.12.2026 11:24'), Date.parse('2026-12-04T11:24:00+03:00'));
  assert.equal(parseDate('Fri, 04 Dec 2026 11:24:00 +0300'), Date.parse('2026-12-04T11:24:00+03:00'));
  assert.equal(parseDate('2026-12-04 11:24:00'), Date.parse('2026-12-04T11:24:00+03:00'));
  const now = Date.parse('2026-12-04T06:00:00+03:00');
  for (const edition of ['sabah', 'aksam', 'gunluk']) {
    const [from, to] = collect.timeRange({ edition }, {}, now);
    assert.ok(from < to && to <= now + 60e3, edition);
  }
});

test('yerel ağ adresleri engellenir', () => {
  const { isPrivateIp } = require('../server/fetch/http');
  for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.1.1', '169.254.169.254', '::1']) assert.ok(isPrivateIp(ip), ip);
  assert.ok(!isPrivateIp('93.184.216.34'));
});

test('büyük harfli son dakika ön eki temizlenir, farklı iller birleşmez', () => {
  const { cleanTitle } = require('../server/pipeline/text');
  const { cluster } = require('../server/pipeline/cluster');
  assert.equal(cleanTitle('SON DAKİKA | Metro ihalesi tamamlandı', 'x'), 'Metro ihalesi tamamlandı');
  const mk = (title, url) => ({ title, url, description: 'Valilik eğitime ara verildiğini duyurdu.', source: url, weight: 80, published: Date.now(), tags: [] });
  assert.equal(cluster([mk('Ankara Valiliği duyurdu: Okullar yarın tatil', 'a'), mk('İzmir Valiliği duyurdu: Okullar yarın tatil', 'b')]).length, 2);
});

test('telefon/internet erişimi giriş kodu ister', async () => {
  const { spawn } = require('child_process');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ehs-g-'));
  const port = 4400 + Math.floor(Math.random() * 400);
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'index.js')], { env: { ...process.env, PORT: String(port), EHS_DATA: data, EHS_PASSWORD: '' }, stdio: 'ignore' });
  try {
    await new Promise(r => setTimeout(r, 700));
    const http = require('http');
    const req = (p, { method = 'GET', host = 'ornek.trycloudflare.com', body, cookie } = {}) => new Promise((ok, no) => {
      const r = http.request({ port, path: p, method, headers: { host, ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) } }, res => { let d = ''; res.on('data', c => { d += c; }); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, body: d })); });
      r.on('error', no); if (body) r.write(JSON.stringify(body)); r.end();
    });
    assert.equal((await req('/', { host: `localhost:${port}` })).status, 200);
    assert.equal((await req('/')).status, 302);
    assert.equal((await req('/api/concepts')).status, 401);
    assert.equal((await req('/giris')).status, 200);
    assert.equal((await req('/api/telefon')).status, 401);
    const info = JSON.parse((await req('/api/telefon', { host: `localhost:${port}` })).body);
    assert.match(info.code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.equal((await req('/api/giris', { method: 'POST', body: { kod: 'YANLIS-KOD' } })).status, 401);
    const ok = await req('/api/giris', { method: 'POST', body: { kod: info.code.toLowerCase().replace('-', ' ') } });
    assert.equal(ok.status, 200);
    const cookie = ok.headers['set-cookie'][0].split(';')[0];
    assert.equal((await req('/api/concepts', { cookie })).status, 200);
    assert.equal((await req('/api/telefon', { cookie })).status, 403);
  } finally { child.kill(); fs.rmSync(data, { recursive: true, force: true }); }
});

test('şifresiz giriş bağlantısı oturum açar', async () => {
  const { spawn } = require('child_process');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ehs-l-'));
  const port = 4800 + Math.floor(Math.random() * 100);
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server', 'index.js')], { env: { ...process.env, PORT: String(port), EHS_DATA: data, EHS_PASSWORD: 'Parola-xyz-123' }, stdio: 'ignore' });
  try {
    await new Promise(r => setTimeout(r, 700));
    const http = require('http');
    const req = (p, host = 'x.onrender.com', cookie) => new Promise((ok, no) => {
      const r = http.request({ port, path: p, headers: { host, ...(host.startsWith('localhost') ? {} : { 'x-forwarded-for': '9.9.9.9' }), ...(cookie ? { cookie } : {}) } }, res => { let d = ''; res.on('data', c => { d += c; }); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, body: d })); });
      r.on('error', no); r.end();
    });
    assert.equal((await req('/api/baglanti')).status, 401);
    const { url } = JSON.parse((await req('/api/baglanti', `localhost:${port}`)).body);
    const key = url.split('/giris/')[1];
    assert.equal(key.length, 32);
    assert.equal((await req('/giris/' + 'a'.repeat(32))).headers.location, '/giris');
    const ok = await req('/giris/' + key);
    assert.equal(ok.headers.location, '/');
    const cookie = ok.headers['set-cookie'][0].split(';')[0];
    assert.equal((await req('/api/concepts', 'x.onrender.com', cookie)).status, 200);
  } finally { child.kill(); fs.rmSync(data, { recursive: true, force: true }); }
});
