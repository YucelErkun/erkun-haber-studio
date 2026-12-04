'use strict';

const { matcher, isJunk } = require('./text');

const compiled = new Map();
const matchFor = c => {
  if (!compiled.has(c.id)) compiled.set(c.id, matcher(c.keywords));
  return compiled.get(c.id);
};

/* Konseptin taraması gereken akışlar */
function feedsFor(concept, sources, { international = false } = {}) {
  const wanted = new Set([...concept.trusted, ...concept.filtered]);
  return sources.filter(s =>
    (s.lang !== 'en' || international) &&
    (!concept.minWeight || s.w >= concept.minWeight) &&
    s.tags.some(t => wanted.has(t)));
}

/* 0 → konsept dışı, (0,1] → ilgililik */
function relevance(item, concept) {
  if (isJunk(item.title)) return 0;
  if (concept.minWeight && item.weight < concept.minWeight) return 0;
  if (concept.excludeCategory && item.categories.some(c => concept.excludeCategory.test(c))) return 0;

  const match = matchFor(concept);
  const inTitle = match ? match(item.title) : 0;
  const inBody = match && !concept.titleOnly ? match(`${item.description} ${item.categories.join(' ')}`) : 0;

  if (item.tags.some(t => concept.trusted.includes(t))) {
    if (!match) return 0.8;
    return Math.min(1, 0.7 + 0.15 * inTitle + 0.05 * inBody);
  }
  if (!item.tags.some(t => concept.filtered.includes(t)) || !match) return 0;
  // Genel akışlarda tek bir gövde geçişi yeterli değildir.
  if (!inTitle && inBody < 2) return 0;
  return Math.min(1, 0.35 + 0.3 * inTitle + 0.08 * inBody);
}

module.exports = { feedsFor, relevance };
