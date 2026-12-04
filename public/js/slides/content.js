/* Kural tabanlı metin seçimi. Hiçbir cümle yeniden yazılmaz; yalnızca kaynaklardan seçilir. */

const lower = s => String(s || '').toLocaleLowerCase('tr');
export const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;

const ABBR = /(?:^|\s)(?:dr|prof|doç|yrd|av|sn|st|no|vb|vs|bkz|örn|alb|gen|org|apt|mah|cad|sok|mr|mrs|inc|ltd|[a-zçğıöşü])\.$/i;

export function sentences(text) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?…]["”’)]?)\s+(?=["“‘(]?[\p{Lu}\p{N}])/u);
  const out = [];
  for (const part of raw) {
    const prev = out[out.length - 1];
    if (prev && (ABBR.test(prev) || /\s\d{1,2}\.$/.test(prev))) out[out.length - 1] = prev + ' ' + part;
    else if (part) out.push(part);
  }
  return out.filter(s => s.length > 20 && !/(…|\.\.\.)$/.test(s) || s.length > 90);
}

const stems = s => new Set(lower(s).replace(/[’']\p{L}+/gu, '').split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 3).map(w => w.slice(0, 5)));

function overlap(a, b) {
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / (Math.min(a.size, b.size) || 1);
}

const unique = list => {
  const seen = [];
  return list.filter(s => {
    const k = stems(s);
    if (seen.some(o => overlap(k, o) > 0.75)) return false;
    seen.push(k);
    return true;
  });
};

/* Haberin eldeki tüm cümleleri: tam metin varsa o, yoksa kaynak özetleri */
export function material(story) {
  const body = (story.paragraphs || []).flatMap(sentences);
  if (words(body.join(' ')) >= 60) return unique(body);
  const summaries = [story.description, ...story.sources.map(s => s.description)].flatMap(sentences);
  const merged = unique([...body, ...summaries]);
  if (merged.length) return merged;
  const fallback = (story.description || '').trim();
  return fallback ? [fallback] : [];
}

function score(sentence, index, titleStems) {
  const k = stems(sentence);
  let s = 3 / (1 + index * 0.35) + 2.5 * overlap(k, titleStems);
  if (/\d/.test(sentence)) s += 0.6;
  if (/["“”]/.test(sentence)) s += 0.2;
  const n = words(sentence);
  if (n < 8) s -= 1.2;
  if (n > 45) s -= 0.8;
  return s;
}

/* mod: kisa | detayli | bulten */
export function select(story, mode, conceptId) {
  const all = material(story);
  const total = words(all.join(' '));
  const lead = [];
  const leadMax = mode === 'kisa' ? 60 : 55;
  for (const s of all) {
    if (lead.length && words([...lead, s].join(' ')) > leadMax) break;
    lead.push(s);
    if (lead.length === (mode === 'kisa' ? 3 : 2)) break;
  }
  if (mode === 'kisa') return { lead, rest: [], figures: [], total };

  const share = conceptId === 'ozel-dosya' || conceptId === 'analiz' ? 0.75 : 0.65;
  const budget = mode === 'bulten' ? 90 : Math.min(conceptId === 'ozel-dosya' ? 700 : 460, Math.max(130, Math.round(total * share)));
  const titleStems = stems(story.title);
  const pool = all.map((s, i) => ({ s, i, v: score(s, i, titleStems) })).slice(lead.length).sort((a, b) => b.v - a.v);
  const chosen = [];
  let used = words(lead.join(' '));
  for (const c of pool) {
    if (used >= budget) break;
    chosen.push(c);
    used += words(c.s);
  }
  let rest = chosen.sort((a, b) => a.i - b.i).map(c => c.s);

  let figures = [];
  if (mode === 'detayli') {
    const numeric = rest.filter(s => /(%|yüzde|milyon|milyar|bin\s|\d{2,})/i.test(s) && words(s) <= 32);
    if (numeric.length >= 3) {
      const take = numeric.slice(0, 4);
      const others = rest.filter(s => !take.includes(s));
      if (words(others.join(' ')) >= 70) { figures = take; rest = others; }
    }
  }
  return { lead, rest, figures, total };
}
