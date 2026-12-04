'use strict';

/* Haber sayfasından kural tabanlı gövde metni çıkarımı. */

const { getText } = require('./http');
const { toText } = require('./html');

const NOISE = /(haberin devam[ıi]|haberle ilgili daha fazlas|ilgili haber|abone ol|takip edin|t[ıi]klay[ıi]n|[çc]erez|cookie|t[üu]m haklar[ıi] sakl|google news|whatsapp (kanal|ihbar)|reklam|yorum yaz|kaynak g[öo]sterilmeden|ayd[ıi]nlatma metni|uygulamam[ıi]z[ıi] indir|bildirimleri a[çc]|foto galeri|videoyu izle|^editör|^etiketler|^payla[şs])/i;

function clean(paragraphs) {
  const seen = new Set();
  return paragraphs.map(p => p.trim()).filter(p => {
    if (p.length < 45 || (p.length < 220 && NOISE.test(p))) return false;
    if (!/[.!?…"”’']$/.test(p) && p.length < 110) return false;
    const key = p.slice(0, 80).toLocaleLowerCase('tr');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 60);
}

function fromJsonLd(html) {
  const scripts = html.match(/<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || [];
  let best = '';
  const walk = node => {
    if (!node || typeof node !== 'object') return;
    if (typeof node.articleBody === 'string' && node.articleBody.length > best.length) best = node.articleBody;
    Object.values(node).forEach(walk);
  };
  for (const s of scripts) {
    const body = s.replace(/^<script[^>]*>|<\/script>$/gi, '').trim();
    try { walk(JSON.parse(body)); }
    catch { try { walk(JSON.parse(body.replace(/[\u0000-\u001f]+/g, ' '))); } catch { /* bozuk blok atlanır */ } }
  }
  if (!best) return [];
  const parts = best.split(/<\/p>|<br\s*\/?>|\n{1,}/i).map(toText).filter(Boolean);
  return clean(parts);
}

function fromParagraphs(html) {
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|nav|aside|footer|header|form|figure|iframe|svg)\b[\s\S]*?<\/\1>/gi, ' ');
  const regions = stripped.match(/<article[\s>][\s\S]*?<\/article>/gi) || [];
  const extract = region => clean((region.match(/<p[\s>][\s\S]*?<\/p>/gi) || []).map(toText));
  const size = ps => ps.join(' ').length;
  let best = [];
  for (const r of regions) { const ps = extract(r); if (size(ps) > size(best)) best = ps; }
  if (size(best) < 500) { const all = extract(stripped); if (size(all) > size(best)) best = all; }
  return best;
}

/* Haber gövdesindeki fotoğraflar (simge, logo, reklam ve küçük görseller elenir) */
function inlineImages(html, first) {
  const regions = html.match(/<article[\s>][\s\S]*?<\/article>/gi) || [];
  const area = regions.sort((a, b) => b.length - a.length)[0] || '';
  const out = first ? [first] : [];
  for (const m of area.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = (/\b(?:data-src|data-original|data-lazy-src|src)=["'](https?:\/\/[^"']+)["']/i.exec(tag) || [])[1];
    if (!src || /\.(svg|gif)(\?|$)|logo|icon|avatar|sprite|banner|reklam|ads?\//i.test(src)) continue;
    const w = Number((/\bwidth=["']?(\d+)/i.exec(tag) || [])[1] || 0);
    if (w && w < 300) continue;
    const url = toText(src).trim();
    if (!out.includes(url)) out.push(url);
    if (out.length >= 10) break;
  }
  return out;
}

function extractArticle(html) {
  const ld = fromJsonLd(html);
  const p = fromParagraphs(html);
  const size = ps => ps.join(' ').length;
  const chosen = size(ld) >= 400 && size(ld) >= size(p) * 0.6 ? ld : p;
  const meta = /<meta[^>]+(?:property|name)=["']og:description["'][^>]+content=(["'])([\s\S]*?)\1/i.exec(html);
  const og = /<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["'][^>]+content=(["'])([\s\S]*?)\1/i.exec(html)
    || /<meta[^>]+content=(["'])([\s\S]*?)\1[^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i.exec(html);
  const image = og && /^https?:\/\//i.test(og[2].trim()) && !/\.svg(\?|$)|\/logo/i.test(og[2]) ? toText(og[2]).trim() : '';
  return { paragraphs: chosen, summary: meta ? toText(meta[2]) : '', image, images: inlineImages(html, image) };
}

const cache = new Map();

async function readArticle(url) {
  if (cache.has(url)) return cache.get(url);
  const result = extractArticle(await getText(url, { timeout: 10000 }));
  cache.set(url, result);
  if (cache.size > 400) cache.delete(cache.keys().next().value);
  return result;
}

module.exports = { readArticle, extractArticle };
