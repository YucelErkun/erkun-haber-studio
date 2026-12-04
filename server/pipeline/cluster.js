'use strict';

/* Benzer haberleri tek pakette toplar: TF-IDF kosinüs benzerliği + başlık örtüşmesi. */

const { tokens, cleanTitle } = require('./text');

const WINDOW = 72 * 3600e3;

/* Farklı illeri anlatan benzer başlıklar ("Ankara'da / İstanbul'da okullar tatil") birleştirilmez. */
const PROVINCES = new Set(tokens('adana adıyaman afyon ağrı aksaray amasya ankara antalya ardahan artvin aydın balıkesir bartın batman bayburt bilecik bingöl bitlis bolu burdur bursa çanakkale çankırı çorum denizli diyarbakır düzce edirne elazığ erzincan erzurum eskişehir gaziantep giresun gümüşhane hakkari hatay ığdır isparta istanbul izmir kahramanmaraş karabük karaman kars kastamonu kayseri kırıkkale kırklareli kırşehir kilis kocaeli konya kütahya malatya manisa mardin mersin muğla muş nevşehir niğde ordu osmaniye rize sakarya samsun siirt sinop sivas şanlıurfa şırnak tekirdağ tokat trabzon tunceli uşak yalova yozgat zonguldak'));

function differentPlace(a, b) {
  const x = [...a.set].filter(t => PROVINCES.has(t));
  const y = [...b.set].filter(t => PROVINCES.has(t));
  return x.length > 0 && y.length > 0 && !x.some(t => y.includes(t));
}

function vector(weighted, idf) {
  const v = new Map();
  for (const [list, w] of weighted) for (const t of list) v.set(t, (v.get(t) || 0) + w);
  let norm = 0;
  for (const [t, f] of v) { const x = Math.sqrt(f) * idf(t); v.set(t, x); norm += x * x; }
  norm = Math.sqrt(norm) || 1;
  for (const [t, x] of v) v.set(t, x / norm);
  return v;
}

function cosine(a, b) {
  if (a.size > b.size) [a, b] = [b, a];
  let s = 0;
  for (const [t, x] of a) { const y = b.get(t); if (y) s += x * y; }
  return s;
}

function prepare(items) {
  const docs = items.map(item => {
    const tt = tokens(cleanTitle(item.title, item.source));
    const dt = tokens(item.description).slice(0, 50);
    return { item, tt, dt, set: new Set(tt) };
  });
  const df = new Map();
  for (const d of docs) for (const t of new Set([...d.tt, ...d.dt])) df.set(t, (df.get(t) || 0) + 1);
  // Küçük havuzlarda ortak sözcüklerin değeri sıfırlanmasın diye taban büyüklük kullanılır.
  const corpus = Math.max(docs.length, 60);
  const idf = t => Math.log(1 + corpus / (df.get(t) || 1));
  for (const d of docs) {
    d.title = vector([[d.tt, 1]], idf);
    d.all = vector([[d.tt, 2], [d.dt, 1]], idf);
  }
  return docs;
}

function similarity(a, b) {
  if (Math.abs(a.item.published - b.item.published) > WINDOW) return 0;
  if (a.item.url === b.item.url) return 1;
  let shared = 0;
  for (const t of a.set) if (b.set.has(t)) shared++;
  if (shared < 2 || differentPlace(a, b)) return 0;
  const jaccard = shared / (a.set.size + b.set.size - shared);
  const score = 0.55 * cosine(a.title, b.title) + 0.45 * cosine(a.all, b.all);
  return jaccard >= 0.6 ? Math.max(score, jaccard) : score;
}

function cluster(items, threshold = 0.4) {
  const docs = prepare(items).sort((a, b) => b.item.weight - a.item.weight || b.item.published - a.item.published);
  const clusters = [];
  const index = new Map(); // başlık sözcüğü → küme numaraları

  for (const d of docs) {
    const hits = new Map();
    for (const t of d.set) for (const c of index.get(t) || []) hits.set(c, (hits.get(c) || 0) + 1);
    let best = null, bestScore = 0;
    for (const [id, shared] of hits) {
      if (shared < 2) continue; // benzerlik için en az iki ortak başlık sözcüğü gerekir
      const c = clusters[id];
      const seed = similarity(d, c[0]);
      let top = seed;
      if (c.slice(0, 8).some(m => differentPlace(d, m))) continue;
      for (let i = 1; i < Math.min(c.length, 8); i++) top = Math.max(top, similarity(d, c[i]));
      // Zincirleme birleşmeyi önlemek için çekirdek habere de yakınlık aranır.
      if (top >= threshold && seed >= threshold * 0.65 && top > bestScore) { best = id; bestScore = top; }
    }
    if (best === null) { best = clusters.length; clusters.push([]); }
    clusters[best].push(d);
    for (const t of d.set) {
      if (!index.has(t)) index.set(t, new Set());
      index.get(t).add(best);
    }
  }
  return clusters.map(c => c.map(d => d.item));
}

module.exports = { cluster };
