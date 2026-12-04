'use strict';

/* Görülen haberler 14 gün saklanır; tarih filtresi RSS penceresinden geriye gidebilir. */

const fs = require('fs');
const path = require('path');

const FILE = path.join(process.env.EHS_DATA || path.join(__dirname, '..', '..', 'data'), 'arsiv.json');
const KEEP = 14 * 86400e3;
const MAX = 12000;
let items = null;

function load() {
  if (items) return items;
  items = new Map();
  try { for (const it of JSON.parse(fs.readFileSync(FILE, 'utf8'))) items.set(it.url + '|' + it.source, it); }
  catch { /* ilk çalıştırma */ }
  return items;
}

function remember(fresh) {
  const map = load();
  for (const it of fresh) {
    const key = it.url + '|' + it.source;
    const old = map.get(key);
    const tags = old ? [...new Set([...old.tags, ...it.tags])] : it.tags;
    map.set(key, { ...it, tags, content: it.content.slice(0, 5000), published: old && !it.dated ? old.published : it.published });
  }
  const cutoff = Date.now() - KEEP;
  let list = [...map.values()].filter(i => i.published >= cutoff).sort((a, b) => b.published - a.published).slice(0, MAX);
  items = new Map(list.map(i => [i.url + '|' + i.source, i]));
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(list));
    fs.renameSync(FILE + '.tmp', FILE);
  } catch (err) { console.warn('Arşiv yazılamadı:', err.message); }
}

const all = () => [...load().values()];

module.exports = { remember, all };
