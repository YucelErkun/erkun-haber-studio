'use strict';
/* Haberler neden gelmiyor? Her akışı dener, sonucu tani-sonuc.txt dosyasına yazar. */
const fs = require('fs');
const path = require('path');
const http = require('http');

const OUT = path.join(__dirname, 'tani-sonuc.txt');
const lines = [];
const log = s => { lines.push(s); console.log(s); fs.writeFileSync(OUT, lines.join('\r\n')); };

const reason = err => {
  const c = err.cause;
  const code = c && (c.code || (c.errors && c.errors[0] && c.errors[0].code) || c.message);
  return (err.name === 'TimeoutError' ? 'zaman aşımı' : err.message) + (code ? ' [' + code + ']' : '');
};

const studioOpen = () => new Promise(done => {
  const req = http.get({ host: '127.0.0.1', port: 4173, path: '/api/concepts', timeout: 3000 }, res => { res.resume(); done('açık (HTTP ' + res.statusCode + ')'); });
  req.on('timeout', () => req.destroy(new Error('zaman aşımı')));
  req.on('error', e => done('kapalı (' + (e.code || e.message) + ')'));
});

(async () => {
  log('Erkun Haber Studio tanı · ' + new Date().toISOString());
  log('Node ' + process.version + ' · ' + process.platform);
  if (Number(process.versions.node.split('.')[0]) < 18) return log('SORUN: Node.js 18 ya da üstü gerekli. https://nodejs.org');
  log('Studio sunucusu: ' + await studioOpen());
  log('Haber arşivi: ' + (fs.existsSync(path.join(__dirname, 'data', 'arsiv.json')) ? 'var' : 'yok'));
  const proxies = Object.keys(process.env).filter(k => /^(https?|all)_proxy$/i.test(k));
  log('Vekil sunucu değişkeni: ' + (proxies.join(', ') || 'yok'));

  const sources = require('./server/config/sources');
  const { fetchFeed } = require('./server/fetch/feed');
  const { mapLimit } = require('./server/fetch/http');
  log('\r\n' + sources.length + ' akış deneniyor, bir iki dakika sürebilir...\r\n');
  let ok = 0;
  const codes = {};
  await mapLimit(sources, 8, async feed => {
    try {
      const items = await fetchFeed(feed);
      ok++;
      const newest = Math.max(...items.map(i => i.published));
      log('TAMAM  ' + feed.name + ' · ' + items.length + ' haber · en yeni ' + new Date(newest).toISOString().slice(0, 16) + ' · ' + feed.url);
    } catch (err) {
      const r = reason(err);
      const key = (err.cause && err.cause.code) || (typeof err.code === 'string' && err.code) || r;
      codes[key] = (codes[key] || 0) + 1;
      log('HATA   ' + feed.name + ' · ' + r + ' · ' + feed.url);
    }
  });
  log('\r\nSONUÇ: ' + ok + '/' + sources.length + ' akış yanıt verdi.');
  for (const [r, n] of Object.entries(codes).sort((a, b) => b[1] - a[1])) log('  ' + n + ' × ' + r);
})().catch(err => log('Tanı çalışamadı: ' + (err.stack || err.message)));
