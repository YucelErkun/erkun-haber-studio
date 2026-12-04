/* Slayt sayfalarının yerleşimi. Her fonksiyon { kind, title, paint(ctx) } döndürür. */

import { M, W, SIZE, FOOT, H, tall, fit, title, text, label, rect, alpha, ticks, wrap, font, measureCtx, ellipsize, drawPhoto, credit } from './draw.js';
import { words } from './content.js';

const SANS = '"EHS Sans"';
const kicker = (ctx, t, str, y) => {
  rect(ctx, M, y + 4, 40, 8, t.accent);
  label(ctx, str, M + 56, y - 6, { size: 28, weight: 700, color: t.accent, family: SANS, maxW: W - 60 });
};
const headline = (t, str, o) => fit(t.upper ? str.toLocaleUpperCase('tr') : str, { weight: t.weight, family: t.head, lh: t.head.includes('Serif') ? 1.14 : 1.08, ...o });
const sourceNames = (sources, n = 3) => sources.slice(0, n).map(s => s.name).join(', ') + (sources.length > n ? ` +${sources.length - n}` : '');
export const sourceLine = sources => 'Kaynak: ' + sourceNames(sources);

/* ---------------- İçindekiler ---------------- */

export function contents(t, stories) {
  const pages = [];
  for (let i = 0; i < stories.length;) {
    const rows = [];
    let used = 0;
    while (i < stories.length) {
      const b = fit(stories[i].title, { weight: 600, family: t.body, max: 36, min: 34, width: W - 90, lines: 3, lh: 1.26 });
      const h = Math.max(b.height, 44) + 42;
      if (rows.length && used + h > FOOT - 342) break;
      rows.push({ b, h, story: stories[i] });
      used += h;
      i++;
    }
    pages.push(rows);
  }
  return pages.map((rows, p) => ({
    kind: 'icindekiler', title: 'Kısaca',
    paint(ctx) {
      label(ctx, 'Kısaca', M, 150, { size: 66, weight: t.weight, color: t.ink, family: t.head });
      label(ctx, `${stories.length} haber${pages.length > 1 ? `, bölüm ${p + 1}/${pages.length}` : ''}`, SIZE - M, 178, { size: 26, weight: 500, color: t.muted, family: SANS, align: 'right' });
      let y = 260;
      rect(ctx, M, y, W, 4, t.ink);
      y += 24;
      for (const r of rows) {
        const no = stories.indexOf(r.story) + 1;
        label(ctx, String(no).padStart(2, '0'), M, y - 2, { size: 38, weight: 900, color: no % 2 ? t.accent : t.second, family: SANS });
        text(ctx, r.b, M + 90, y, t.ink);
        y += r.h;
        rect(ctx, M, y - 22, W, 1, t.rule);
      }
    },
  }));
}

/* ---------------- Özet / haber açılışı / kısa haber ---------------- */

/* Sığan en uzun cümle dizisi; sığmayanlar detay sayfasına geçer */
function fitLead(lead, o) {
  for (let n = lead.length; n > 0; n--) {
    const b = fit(lead.slice(0, n).join(' '), o);
    if (!b.cut) return { body: b, overflow: lead.slice(n) };
  }
  return { body: null, overflow: lead };
}

const light = (t, bg = '#0A0D14') => ({ ...t, bg, ink: '#FFFFFF', soft: 'rgba(255,255,255,.9)', muted: 'rgba(255,255,255,.7)', rule: 'rgba(255,255,255,.24)', panel: 'rgba(255,255,255,.08)', light: false });

function photoSummary(t, story, lead, { kind, tag, photo, layout }) {
  const n = story.coverage;
  const spread = n > 1 ? `${n} yayında yer aldı` : 'Tek kaynaktan';
  if (layout === 'tam') {
    const own = light(t);
    const h = headline(own, story.title, { max: 78, min: 42, height: 330, lines: 5 });
    const { body, overflow } = fitLead(lead, { weight: 400, family: t.body, max: 32, min: 26, width: W, height: 260, lh: 1.42 });
    return {
      kind, title: story.title, bare: true, theme: own, overflow,
      backdrop: ctx => {
        drawPhoto(ctx, photo, 0, 0, SIZE, H);
        const g = ctx.createLinearGradient(0, 220 + tall() * 0.7, 0, H);
        g.addColorStop(0, 'rgba(6,9,16,0)'); g.addColorStop(0.45, 'rgba(6,9,16,.72)'); g.addColorStop(1, 'rgba(6,9,16,.96)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, SIZE, H);
      },
      paint(ctx) {
        credit(ctx, photo.credit, SIZE - M, 40);
        let y = FOOT - 44 - (body ? body.height + 36 : 0);
        if (body) text(ctx, body, M, y + 36, own.soft);
        y -= h.height;
        title(ctx, h, M, y, own.ink);
        kicker(ctx, own, tag, y - 66);
      },
    };
  }
  const h = headline(t, story.title, { max: 66, min: 40, height: 230, lines: 4 });
  const base = 360 + 104 + h.height + 40;
  const { body, overflow } = fitLead(lead, { weight: 400, family: t.body, max: 40, min: 29, width: W, height: FOOT - 40 - base, lh: 1.4 });
  // Metin kısaysa fotoğraf büyür; sayfanın altında boşluk kalmaz.
  const spare = FOOT - 40 - (base + (body ? body.height : 0));
  // Kullanıcı yüksekliği belirlediyse o kullanılır; metin sığmazsa en küçük yazıyla sınırlanır.
  const PH = photo.ph ? Math.max(260, Math.min(photo.ph, 360 + spare)) : 360 + Math.max(0, Math.min(240 + tall(), spare - 30));
  const top = PH + 104;
  const bodyTop = top + h.height + 40;
  return {
    kind, title: story.title, bare: true, overflow,
    paint(ctx) {
      drawPhoto(ctx, photo, 0, 10, SIZE, PH);
      credit(ctx, photo.credit, SIZE - 30, 40);
      kicker(ctx, t, tag, PH + 52);
      title(ctx, h, M, top, t.ink);
      rect(ctx, M, bodyTop - 22, 120, 6, t.accent);
      if (body) text(ctx, body, M, bodyTop, t.soft);
    },
  };
}

export function summary(t, story, lead, { kind, tag, photo, layout }) {
  if (photo && layout !== 'yok') return photoSummary(t, story, lead, { kind, tag, photo, layout });
  const long = lead.join(' ');
  // Instagram'da hızlı okunsun: büyük başlık, büyük metin, kaynak bilgisi yalnızca alt satırda.
  const h = headline(t, story.title, { max: long ? 80 : 104, min: 44, height: long ? 320 : 480, lines: long ? 4 : 6 });
  const boxH = 0;
  const top = 214;
  const bodyTop = top + h.height + 62;
  const short = words(long) < 40;
  const body = long ? fit(long, { weight: 400, family: t.body, max: short ? 56 : 46, min: 30, width: W, height: FOOT - 50 - bodyTop, lh: 1.42 }) : null;
  return {
    kind, title: story.title,
    paint(ctx) {
      // Kısa metinlerde blok, boşluk altta toplanmayacak biçimde ortalanır.
      const used = bodyTop + (body ? body.height : 0);
      const shift = Math.max(0, Math.min(150 + tall() / 2, (FOOT - boxH - 60 - used) / 2));
      kicker(ctx, t, tag, 148 + shift);
      title(ctx, h, M, top + shift, t.ink);
      rect(ctx, M, bodyTop - 34 + shift, 120, 6, t.accent);
      if (body) text(ctx, body, M, bodyTop + shift, t.soft);
    },
  };
}

/* ---------------- Detay: cümle sınırında, dengeli sayfalama ---------------- */

const DENSITY = { ferah: 40, dengeli: 35, yogun: 31 };

function setPage(t, chunk, size) {
  const ctx = measureCtx();
  ctx.font = font(400, size, t.body);
  const paragraphs = [];
  for (let i = 0; i < chunk.length; i += 2) paragraphs.push(wrap(ctx, chunk.slice(i, i + 2).join(' '), W - 8));
  const lh = size * 1.52;
  const height = paragraphs.reduce((s, p) => s + p.length * lh, 0) + (paragraphs.length - 1) * size * 0.8;
  return { paragraphs, lh, size, height, font: ctx.font };
}

function greedy(t, list, size, limit) {
  const pages = [[]];
  for (const s of list) {
    const page = pages[pages.length - 1];
    if (page.length && setPage(t, [...page, s], size).height > limit) pages.push([s]);
    else page.push(s);
  }
  return pages;
}

export function paginate(t, list, density, room) {
  const size = DENSITY[density] || DENSITY.dengeli;
  // Tek başına sayfaya sığmayan cümle noktalı virgül/virgülden ya da ortadan bölünür.
  const queue = [...list];
  const parts = [];
  while (queue.length) {
    const s = queue.shift();
    if (setPage(t, [s], size).height <= room) { parts.push(s); continue; }
    const w = s.split(' ');
    const mid = Math.ceil(w.length / 2);
    queue.unshift(w.slice(0, mid).join(' '), w.slice(mid).join(' '));
  }
  if (!parts.length) return [];
  let pages = greedy(t, parts, size, room);
  const count = pages.length;
  if (count > 1) {
    let lo = room * 0.4, hi = room;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (greedy(t, parts, size, mid).length > count) lo = mid; else hi = mid;
    }
    pages = greedy(t, parts, size, hi);
  }
  // Boşluk kalıyorsa tüm bölümde punto birlikte büyütülür.
  let best = size;
  for (let s = size + 1; s <= size + 9; s++) {
    if (pages.every(p => setPage(t, p, s).height <= room)) best = s; else break;
  }
  return pages.map(p => ({ ...setPage(t, p, best), words: words(p.join(' ')) }));
}

export function details(t, story, list, density) {
  const h = headline(t, story.title, { max: 40, min: 30, lines: 3, height: 130 });
  const top = 148 + h.height + 56;
  const room = FOOT - 36 - top;
  const pages = paginate(t, list, density, room);
  return pages.map((p, i) => ({
    kind: 'detay', title: story.title,
    paint(ctx) {
      text(ctx, h, M, 144, t.ink);
      const lineY = top - 32;
      rect(ctx, M, lineY, W, 2, t.rule);
      rect(ctx, M, lineY - 2, 120, 6, t.accent);
      if (pages.length > 1) label(ctx, `Detay ${i + 1}/${pages.length}`, SIZE - M, lineY - 34, { size: 21, weight: 700, color: t.muted, family: SANS, align: 'right' });
      let y = top + Math.max(0, Math.min(40, (room - p.height) / 2));
      ctx.font = p.font;
      ctx.fillStyle = t.soft;
      for (const para of p.paragraphs) {
        for (const line of para) { ctx.fillText(line, M, y + (p.lh - p.size) / 2); y += p.lh; }
        y += p.size * 0.8;
      }
    },
  }));
}

/* ---------------- Dikkat çeken kartlar ---------------- */

/* Rakam kartı: haberdeki çarpıcı sayı kocaman, altında geçtiği cümle */
export function numberCard(t, story, { value, sentence }) {
  // Sayı kocaman, birimi altında: "400 bin yolcu" → 400 bin / yolcu
  const m = /^(%?\s?[\d.,]+%?(?:\s(?:milyar|milyon|bin))?)\s*(.*)$/i.exec(value) || [value, value, ''];
  const num = fit(m[1].replace(/\s+/g, ' '), { weight: 900, family: SANS, max: 300, min: 110, lines: 2, lh: 0.98 });
  const unit = m[2] ? fit(m[2], { weight: 800, family: SANS, max: 64, min: 40, lines: 1 }) : null;
  const body = fit(sentence, { weight: 500, family: t.body, max: 42, min: 28, width: W, lines: 6, height: 300, lh: 1.36 });
  return {
    kind: 'rakam', title: story.title,
    paint(ctx) {
      const uh = unit ? unit.height + 10 : 0;
      const block = 70 + num.height + uh + 50 + body.height;
      const y = 140 + Math.max(0, (FOOT - 180 - block) / 2);
      kicker(ctx, t, 'Rakamla', y);
      text(ctx, num, M, y + 70, t.accent);
      if (unit) text(ctx, unit, M + 6, y + 70 + num.height + 4, t.ink);
      rect(ctx, M, y + 70 + num.height + uh + 18, 160, 8, t.second);
      text(ctx, body, M, y + 70 + num.height + uh + 50, t.soft);
    },
  };
}

/* Alıntı kartı: haberde tırnak içinde geçen söz */
export function quoteCard(t, story, { text: quote, speaker }) {
  const q = fit(quote, { weight: 600, family: '"EHS Serif", Georgia, serif', max: 64, min: 36, width: W, lines: 7, height: 520, lh: 1.24 });
  return {
    kind: 'alinti', title: story.title,
    paint(ctx) {
      const block = 150 + q.height + (speaker ? 90 : 0);
      const y = 120 + Math.max(0, (FOOT - 160 - block) / 2);
      label(ctx, '“', M - 6, y - 40, { size: 260, weight: 700, color: t.accent, family: '"EHS Serif", Georgia, serif' });
      text(ctx, q, M, y + 150, t.ink);
      if (speaker) {
        rect(ctx, M, y + 150 + q.height + 38, 60, 6, t.accent);
        label(ctx, speaker, M + 80, y + 150 + q.height + 26, { size: 30, weight: 700, color: t.soft, family: SANS, maxW: W - 80 });
      }
    },
  };
}

/* ---------------- Ara bilgi slaytları ---------------- */

export function figures(t, story, list) {
  const gap = 26;
  const row = (FOOT - 252 - gap * (list.length - 1)) / list.length;
  const blocks = list.map(s => fit(s, { weight: 500, family: t.body, max: 36, min: 24, width: W - 80, height: row - 36, lh: 1.36 }));
  return {
    kind: 'rakamlar', title: story.title,
    paint(ctx) {
      kicker(ctx, t, 'Rakamlarla', 148);
      blocks.forEach((b, i) => {
        const y = 214 + i * (row + gap);
        rect(ctx, M, y, W, row, t.panel);
        rect(ctx, M, y, 8, row, i % 2 ? t.second : t.accent);
        text(ctx, b, M + 44, y + (row - b.height) / 2, t.ink);
      });
    },
  };
}

export function perspectives(t, story) {
  const list = story.sources.slice(0, 6);
  const row = (FOOT - 272) / list.length;
  const blocks = list.map(s => fit(s.title, { weight: 600, family: t.body, max: 34, min: 24, width: W, height: row - 62, lines: 3, lh: 1.26 }));
  return {
    kind: 'basliklar', title: story.title,
    paint(ctx) {
      kicker(ctx, t, 'Yayınlar nasıl başlık attı', 148);
      list.forEach((s, i) => {
        const y = 222 + i * row;
        label(ctx, s.name, M, y, { size: 24, weight: 800, color: i % 2 ? t.second : t.accent, family: SANS });
        text(ctx, blocks[i], M, y + 36, t.ink);
        if (i < list.length - 1) rect(ctx, M, y + row - 18, W, 1, t.rule);
      });
    },
  };
}

/* ---------------- Kaynakça: hiçbir kaynak atlanmaz ---------------- */

export function bibliography(t, stories) {
  const pages = [[]];
  let used = 0;
  const room = FOOT - 292;
  const push = (item, h) => {
    if (used + h > room && pages[pages.length - 1].length) { pages.push([]); used = 0; }
    pages[pages.length - 1].push(item);
    used += h;
  };
  stories.forEach((story, n) => {
    const b = fit(`${stories.length > 1 ? `${n + 1}. ` : ''}${story.title}`, { weight: 700, family: t.body, max: 27, min: 27, lines: 2, lh: 1.3 });
    // Başlık, ilk kaynağıyla aynı sayfada kalır.
    if (used + b.height + 12 + 66 > room && used) { pages.push([]); used = 0; }
    push({ head: b }, b.height + 14);
    for (const s of story.sources) push({ source: s }, 66);
    used += 20;
  });
  return pages.map((items, p) => ({
    kind: 'kaynakca', title: 'Kaynakça',
    paint(ctx) {
      label(ctx, 'Kaynakça', M, 144, { size: 58, weight: t.weight, color: t.ink, family: t.head });
      if (pages.length > 1) label(ctx, `${p + 1}/${pages.length}`, SIZE - M, 170, { size: 24, weight: 600, color: t.muted, family: SANS, align: 'right' });
      let y = 240;
      rect(ctx, M, y, W, 4, t.ink);
      y += 26;
      for (const it of items) {
        if (it.head) y = text(ctx, it.head, M, y, t.ink) + 14;
        else {
          const s = it.source;
          rect(ctx, M, y + 4, 6, 46, t.accent);
          label(ctx, s.name, M + 24, y, { size: 23, weight: 700, color: t.soft, family: SANS, maxW: W - 30 });
          label(ctx, s.url.replace(/^https?:\/\/(www\.)?/, ''), M + 24, y + 30, { size: 20, weight: 400, color: t.muted, family: SANS, maxW: W - 30 });
          y += 66;
          if (items[items.indexOf(it) + 1]?.head) y += 20;
        }
      }
    },
  }));
}

/* ---------------- İsteğe bağlı kapanış sayfası ---------------- */

export function closing(t, d) {
  const title = d.title ? fit(d.title, { weight: t.weight, family: t.head, max: 86, min: 44, lines: 2, width: W - 80 }) : null;
  const msg = d.message ? fit(d.message, { weight: 400, family: t.body, max: 40, min: 28, width: W - 120, lines: 4, lh: 1.42 }) : null;
  return {
    kind: 'kapanis', title: d.title || 'Kapanış', bare: true,
    paint(ctx) {
      const block = (title ? title.height + 50 : 0) + (msg ? msg.height + 50 : 0) + 110;
      let y = Math.max(140, (H - block) / 2 - 20);
      rect(ctx, SIZE / 2 - 50, y, 100, 8, t.accent);
      y += 58;
      if (title) y = text(ctx, title, SIZE / 2, y, t.ink, 'center') + 46;
      if (msg) y = text(ctx, msg, SIZE / 2, y, t.soft, 'center') + 50;
      label(ctx, d.concept, SIZE / 2, y, { size: 28, weight: 700, color: t.accent, family: SANS, align: 'center' });
      label(ctx, d.date, SIZE / 2, y + 44, { size: 24, weight: 500, color: t.muted, family: SANS, align: 'center' });
    },
  };
}

export { ellipsize };
