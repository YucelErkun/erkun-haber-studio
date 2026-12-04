'use strict';

/*
 * Puanlama (kural tabanlı). Öncelik sırası:
 *   40  yaygınlık   — kaç farklı yayında geçiyor
 *   20  görünürlük  — manşette/akış başında olma ve tekrar sayısı (paylaşım göstergesi)
 *   15  büyük kaynak
 *   15  güncellik
 *   10  konsepte ilgililik
 */

const crypto = require('crypto');
const { cleanTitle, lower } = require('./text');

const clamp = x => Math.max(0, Math.min(1, x));

function category(items) {
  const count = {};
  const map = { gundem: 'Gündem', sondakika: 'Gündem', manset: 'Gündem', ekonomi: 'Ekonomi', finans: 'Ekonomi', girisim: 'Ekonomi', dunya: 'Dünya', spor: 'Spor', teknoloji: 'Teknoloji', bilim: 'Bilim', uzay: 'Bilim', savunma: 'Savunma', otomotiv: 'Otomotiv', kultur: 'Kültür-Sanat', cevre: 'Çevre', egitim: 'Eğitim', universite: 'Eğitim', analiz: 'Analiz', dosya: 'Dosya' };
  for (const it of items) {
    for (const t of it.tags) {
      const label = t.startsWith('city:') ? 'Şehir' : map[t];
      if (label) count[label] = (count[label] || 0) + (label === 'Gündem' ? 0.4 : 1);
    }
  }
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Gündem';
}

function summarize(items, relevanceOf, now = Date.now()) {
  // Yayıncı başına en dolu sürüm
  const byPublisher = new Map();
  for (const it of items) {
    const cur = byPublisher.get(it.source);
    if (!cur || it.description.length + it.content.length > cur.description.length + cur.content.length) byPublisher.set(it.source, it);
  }
  const publishers = [...byPublisher.values()].sort((a, b) => b.weight - a.weight || b.description.length - a.description.length);
  const richness = it => it.weight + Math.min(it.description.length, 400) / 12 + (it.content ? 10 : 0);
  const lead = [...publishers].sort((a, b) => richness(b) - richness(a))[0];
  const longest = [...publishers].sort((a, b) => b.description.length - a.description.length)[0];
  const latest = Math.max(...items.map(i => i.published));
  const first = Math.min(...items.map(i => i.published));

  const n = publishers.length;
  const coverage = clamp(Math.log2(n) / Math.log2(8));
  const headline = items.some(i => i.tags.includes('manset')) ? 0.3 : 0;
  const position = Math.max(...items.map(i => clamp(1 - i.position / 30)));
  const repeats = clamp((items.length - 1) / 10);
  const visibility = clamp(headline + 0.4 * position + 0.5 * repeats);
  const big = publishers.filter(p => p.weight >= 80).length;
  const major = clamp(0.5 * (publishers[0].weight / 100) + 0.5 * (big / 4));
  const recency = Math.exp(-Math.max(0, now - latest) / (20 * 3600e3));
  const relevance = Math.max(...items.map(relevanceOf));

  let popularity = 100 * (0.40 * coverage + 0.20 * visibility + 0.15 * major + 0.15 * recency + 0.10 * relevance);
  const text = Math.max(lead.content.length, longest.description.length);
  if (n === 1 && text < 160) popularity *= 0.65; // tek kaynaklı zayıf içerik geride kalır

  const top = publishers.slice(0, 3);
  const sourceScore = Math.round(clamp(top.reduce((s, p) => s + p.weight, 0) / top.length / 100 + Math.min(n - 1, 5) * 0.012) * 100);

  return {
    id: crypto.createHash('sha1').update(publishers.map(p => p.url).sort()[0]).digest('hex').slice(0, 14),
    title: cleanTitle(lead.title, lead.source),
    description: longest.description,
    content: [...publishers].sort((a, b) => b.content.length - a.content.length)[0].content,
    published: latest,
    firstSeen: first,
    category: category(items),
    lang: lead.lang,
    // "Son dakika" yalnızca başlıkta geçiyorsa ya da son dakika akışında son 90 dakikada yayımlandıysa.
    breaking: (items.some(i => /son dakika/.test(lower(i.title))) && now - latest < 6 * 3600e3) || (items.some(i => i.tags.includes('sondakika')) && now - latest < 90 * 60e3),
    popularity: Math.round(popularity),
    sourceScore,
    coverage: n,
    images: [...new Map([lead, ...publishers, ...items].filter(i => i.image).map(i => [i.image, { url: i.image, source: i.source }])).values()].slice(0, 6),
    sources: publishers.map(p => ({ name: p.source, url: p.url, title: cleanTitle(p.title, p.source), description: p.description, published: p.published, weight: p.weight })),
    leadUrl: lead.url,
  };
}

module.exports = { summarize };
