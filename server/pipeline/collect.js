'use strict';

/* Toplama hattı: akışlar → ilgililik → birleştirme → puanlama */

const sources = require('../config/sources');
const { byId } = require('../config/concepts');
const { fetchFeed } = require('../fetch/feed');
const { mapLimit } = require('../fetch/http');
const { readArticle } = require('../fetch/article');
const { feedsFor, relevance } = require('./relevance');
const { cluster } = require('./cluster');
const { summarize } = require('./rank');
const archive = require('./archive');

const known = new Map(); // id → haber kümesi (tam metin isteği yalnızca bunlar için yapılır)

const dayKey = t => new Date(t + 3 * 3600e3).toISOString().slice(0, 10); // Türkiye saati

function timeRange({ hours, date, edition }, concept, now = Date.now()) {
  if (date) {
    const from = Date.parse(date + 'T00:00:00+03:00');
    return [from, from + 86400e3];
  }
  if (edition === 'sabah' || edition === 'aksam') {
    const today = dayKey(now);
    // Sabah bülteni: dün 18.00'den bugün 12.00'ye. Akşam bülteni: bugün 08.00'den şimdiye.
    let from = edition === 'sabah' ? Date.parse(today + 'T18:00:00+03:00') - 86400e3 : Date.parse(today + 'T08:00:00+03:00');
    let to = edition === 'sabah' ? Date.parse(today + 'T12:00:00+03:00') : now;
    if (from > now) { from -= 86400e3; to = edition === 'sabah' ? to - 86400e3 : from + 16 * 3600e3; }
    return [from, Math.min(to, now)];
  }
  const h = Number(hours) || concept.defaultWindow || (edition === 'gunluk' ? 24 : 48);
  return [now - h * 3600e3, now + 60e3];
}

async function scan(options = {}) {
  const concept = byId[options.concept];
  if (!concept) throw Object.assign(new Error('Bilinmeyen konsept'), { status: 400 });
  const feeds = feedsFor(concept, sources, options);

  const failed = [];
  let ok = 0;
  const fetched = (await mapLimit(feeds, 12, async feed => {
    try { const items = await fetchFeed(feed); ok++; return items; }
    catch (err) { failed.push({ source: feed.name, url: feed.url, reason: err.name === 'TimeoutError' ? 'zaman aşımı' : err.message }); return []; }
  })).flat();
  if (fetched.length) archive.remember(fetched);

  // Canlı sonuçlar arşivle birleştirilir; aynı adres birden çok akışta ise etiketler toplanır.
  const wanted = new Set(feeds.map(f => f.name));
  const merged = new Map();
  for (const it of [...fetched, ...archive.all().filter(i => wanted.has(i.source))]) {
    const key = it.url + '|' + it.source;
    const cur = merged.get(key);
    if (!cur) merged.set(key, { ...it });
    else { cur.tags = [...new Set([...cur.tags, ...it.tags])]; cur.position = Math.min(cur.position, it.position); }
  }

  const [from, to] = timeRange(options, concept);
  const scores = new Map();
  const pool = [...merged.values()].filter(it => {
    if (it.published < from || it.published >= to) return false;
    if (it.lang === 'en' && !options.international) return false;
    const r = relevance(it, concept);
    if (r) scores.set(it, r);
    return r > 0;
  });

  const clusters = cluster(pool).map(items => summarize(items, i => scores.get(i) || 0, Math.min(to, Date.now())));
  clusters.sort((a, b) => b.popularity - a.popularity || b.published - a.published);
  for (const c of clusters) known.set(c.id, c);
  while (known.size > 5000) known.delete(known.keys().next().value);

  return {
    items: clusters.slice(0, 400),
    stats: { feeds: feeds.length, feedsOk: ok, raw: pool.length, merged: pool.length - clusters.length, failed },
    range: [from, Math.min(to, Date.now())],
    scannedAt: Date.now(),
  };
}

/* Seçilen haberlerin tam metni: en güvenilir kaynaktan başlayarak denenir. */
async function details(ids) {
  return mapLimit(ids.slice(0, 60), 5, async id => {
    const c = known.get(id);
    if (!c) return { id, paragraphs: [], missing: true };
    let best = { paragraphs: [], from: null, url: null };
    const images = [];
    const size = ps => ps.join(' ').length;
    for (const s of c.sources.slice(0, 3)) {
      try {
        const a = await readArticle(s.url);
        for (const url of a.images || (a.image ? [a.image] : [])) images.push({ url, source: s.name });
        if (size(a.paragraphs) > size(best.paragraphs)) best = { paragraphs: a.paragraphs, from: s.name, url: s.url };
        if (size(best.paragraphs) > 900) break;
      } catch { /* sıradaki kaynak denenir */ }
    }
    if (size(best.paragraphs) < c.content.length) {
      best = { paragraphs: c.content.match(/[^.!?…]+(?:[.!?…]+(?=\s|$)|$)/g)?.reduce((acc, s, i) => { if (i % 3 === 0) acc.push(s.trim()); else acc[acc.length - 1] += ' ' + s.trim(); return acc; }, []) || [], from: c.sources[0].name, url: c.sources[0].url };
    }
    return { id, ...best, images };
  });
}

module.exports = { scan, details, timeRange };
