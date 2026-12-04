'use strict';

const { getText } = require('./http');
const { toText, entities } = require('./html');

const CACHE_MS = 4 * 60 * 1000;
const cache = new Map();

function tag(block, ...names) {
  for (const n of names) {
    const m = new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i').exec(block);
    if (m && m[1].trim()) return m[1].trim();
  }
  return '';
}

function parseDate(raw) {
  if (!raw) return null;
  const s = toText(raw).replace(/\s+/g, ' ').trim();
  const tr = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(s);
  let t;
  if (tr) t = Date.parse(`${tr[3]}-${tr[2].padStart(2, '0')}-${tr[1].padStart(2, '0')}T${(tr[4] || '12').padStart(2, '0')}:${tr[5] || '00'}:00+03:00`);
  else if (/(Z|[+-]\d{2}:?\d{2}|GMT|UTC)\s*$/i.test(s)) t = Date.parse(s);
  else t = Date.parse(s.replace(' ', /^\d{4}-/.test(s) ? 'T' : ' ') + (/^\d{4}-/.test(s) ? '+03:00' : ' +0300'));
  return Number.isFinite(t) ? t : null;
}

function link(block) {
  const rss = tag(block, 'link');
  if (rss) return entities(rss.replace(/<!\[CDATA\[|\]\]>/g, '').trim());
  const atom = /<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i.exec(block) || /<(?:atom:)?link[^>]*href=["']([^"']+)["']/i.exec(block);
  if (atom) return entities(atom[1]);
  const guid = tag(block, 'guid');
  return /^https?:/.test(guid) ? entities(guid) : '';
}

const IMG_URL = u => /^https?:\/\//i.test(u) && !/\.svg(\?|$)|1x1|pixel|spacer|blank\.(gif|png)|\/logo/i.test(u);
function image(block) {
  const decoded = entities(block);
  const tries = [
    /<media:content[^>]+url=["']([^"']+)["'][^>]*(?:medium=["']image|type=["']image)/i,
    /<media:content[^>]*(?:medium=["']image|type=["']image)[^>]+url=["']([^"']+)["']/i,
    /<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image/i,
    /<enclosure[^>]*type=["']image[^>]+url=["']([^"']+)["']/i,
    /<media:thumbnail[^>]+url=["']([^"']+)["']/i,
    /<media:content[^>]+url=["']([^"']+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["']/i,
    /<enclosure[^>]+url=["']([^"']+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["']/i,
    /<(?:image|img640x360|ipimage|haberResim)>\s*(?:<!\[CDATA\[)?\s*(https?:[^<\]\s]+)/i,
  ];
  for (const re of tries) { const m = re.exec(block); if (m && IMG_URL(entities(m[1]).trim())) return entities(m[1]).trim(); }
  const img = /<img[^>]+src=["'](https?:[^"']+)["']/i.exec(decoded);
  return img && IMG_URL(img[1]) ? img[1].trim() : '';
}

function parseFeed(xml, source, now = Date.now()) {
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || [];
  return blocks.slice(0, 80).map((b, position) => {
    const title = toText(tag(b, 'title'));
    const url = link(b);
    if (!title || !/^https?:\/\//.test(url)) return null;
    const description = toText(tag(b, 'description', 'summary'));
    const content = toText(tag(b, 'content:encoded', 'content'));
    let published = parseDate(tag(b, 'pubDate', 'published', 'updated', 'dc:date'));
    const dated = published !== null;
    if (!dated) published = now - 6 * 3600e3;
    if (published > now) published = now;
    return {
      title, url, published, dated, position, image: image(b),
      description: description || content.slice(0, 400),
      content: content.length > description.length + 80 ? content.slice(0, 12000) : '',
      categories: (b.match(/<category[^>]*>[\s\S]*?<\/category>/gi) || []).map(toText).filter(Boolean),
      source: source.name, weight: source.w, tags: source.tags, lang: source.lang || 'tr',
    };
  }).filter(Boolean);
}

async function fetchFeed(source) {
  const hit = cache.get(source.url);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.items;
  const items = parseFeed(await getText(source.url), source);
  if (!items.length) throw new Error('Akışta haber yok');
  cache.set(source.url, { at: Date.now(), items });
  return items;
}

module.exports = { fetchFeed, parseFeed, parseDate };
