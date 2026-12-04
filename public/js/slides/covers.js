/* Kapak tasarımları. Her tasarım { label, paint, bare?, photo?: "own" | "backdrop", needsEntries?, needsPhotos?, defaults? } tanımlar. */

import { M, W, SIZE, FOOT, H, tall, fit, text, title, label, rect, alpha, motif, drawPhoto, credit } from './draw.js';

const SANS = '"EHS Sans", system-ui, sans-serif';
const SERIF = '"EHS Serif", Georgia, serif';

const luminance = hex => { const [r, g, b] = hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const on = hex => (luminance(hex) > 0.6 ? '#0B1020' : '#FFFFFF');

const headline = (t, d, o) => fit(d.upper || t.upper ? d.title.toLocaleUpperCase('tr') : d.title, {
  weight: t.weight, family: t.head, lh: t.head.includes('Serif') ? 1.14 : 1.08, ...o,
  max: Math.round(o.max * d.scale), min: Math.round(o.min * Math.min(1, d.scale)),
});
const para = (t, str, o) => fit(str, { weight: 500, family: t.body, max: 31, min: 22, lines: 2, lh: 1.35, ...o });
const side = (d, fallback = 'left') => (d.align === 'otomatik' ? fallback : d.align === 'orta' ? 'center' : 'left');
const at = (a, left = M, width = W) => (a === 'center' ? left + width / 2 : left);
const bar = (ctx, a, y, w, h, color, left = M, width = W) => rect(ctx, a === 'center' ? left + (width - w) / 2 : left, y, w, h, color);
const kicker = (ctx, t, str, y, a = 'left') => {
  if (a === 'center') label(ctx, str, SIZE / 2, y - 6, { size: 28, weight: 700, color: t.accent, family: SANS, align: 'center', maxW: W });
  else { rect(ctx, M, y + 4, 40, 8, t.accent); label(ctx, str, M + 56, y - 6, { size: 28, weight: 700, color: t.accent, family: SANS, maxW: W - 60 }); }
};

export const COVERS = {
  vitrin: {
    label: 'Vitrin', bare: true, photo: 'own',
    paint(t, d) {
      const a = side(d);
      const PH = 560 + Math.round(tall() * 0.55);
      const sub = para(t, d.subtitle, { max: 27, min: 22 });
      const h = headline(t, d, { max: 80, min: 40, height: FOOT - 48 - sub.height - 34 - (PH + 74), lines: 4 });
      return ctx => {
        if (d.photo) { drawPhoto(ctx, d.photo, 0, 10, SIZE, PH); credit(ctx, d.photo.credit, SIZE - 30, 40); }
        else { rect(ctx, 0, 10, SIZE, PH, alpha(t.accent, 0.18)); motif(ctx, { ...t, motif: t.motif === 'sehir' ? 'nokta' : t.motif }); }
        ctx.font = `800 28px ${SANS}`;
        const tw = Math.min(W, ctx.measureText(d.concept).width + 48);
        const tx = a === 'center' ? (SIZE - tw) / 2 : M;
        rect(ctx, tx, PH - 18, tw, 56, t.accent);
        label(ctx, d.concept, tx + 24, PH - 4, { size: 28, weight: 800, color: on(t.accent), family: SANS, maxW: W - 48 });
        // Uzun biçimlerde başlık bloğu kalan alanda ortalanır.
        const top = PH + 74 + Math.max(0, (FOOT - 40 - (PH + 74) - (h.height + 26 + sub.height)) / 2) * (tall() > 0 ? 1 : 0);
        text(ctx, sub, at(a), title(ctx, h, at(a), top, t.ink, a) + 26, t.muted, a);
      };
    },
  },
  kolaj: {
    label: 'Fotoğraf kolajı', bare: true, photo: 'own', needsPhotos: 2,
    paint(t, d) {
      const a = side(d);
      const PH = 540 + Math.round(tall() * 0.55), G = 8;
      const sub = para(t, d.subtitle, { max: 27, min: 22 });
      const h = headline(t, d, { max: 76, min: 40, height: FOOT - 48 - sub.height - 30 - (PH + 70), lines: 3 });
      const ph = d.photos.slice(0, 4);
      const half = Math.round((PH - 8) / 2);
      const boxes = ph.length >= 4
        ? [[0, 10, 536, half - 9], [544, 10, 536, half - 9], [0, half + 9, 536, PH - half - 9], [544, half + 9, 536, PH - half - 9]]
        : ph.length === 3
          ? [[0, 10, 668, PH], [676, 10, 404, half - 4], [676, half + 14, 404, PH - half - 4]]
          : [[0, 10, 536, PH], [544, 10, 536, PH]];
      return ctx => {
        ph.forEach((p, i) => drawPhoto(ctx, p, ...boxes[i]));
        const names = [...new Set(ph.map(p => p.credit).filter(Boolean))].join(', ');
        if (names) credit(ctx, names, SIZE - 30, 40);
        rect(ctx, 0, PH + 10, SIZE, 10, t.accent);
        const shift = tall() > 0 ? Math.max(0, (FOOT - 40 - (PH + 94) - (h.height + 24 + sub.height)) / 2) : 0;
        kicker(ctx, t, d.concept, PH + 52 + shift, a);
        text(ctx, sub, at(a), title(ctx, h, at(a), PH + 94 + shift, t.ink, a) + 24, t.muted, a);
      };
    },
  },
  akis: {
    label: 'Gün akışı', needsEntries: true,
    paint(t, d) {
      const h = headline(t, d, { max: 70, min: 42, height: 170, lines: 2 });
      const list = d.entries.slice(0, 5);
      return ctx => {
        kicker(ctx, t, d.concept, 148);
        let y = title(ctx, h, M, 200, t.ink) + 50;
        const row = (FOOT - 60 - y) / list.length;
        rect(ctx, M + 118, y + 10, 3, row * (list.length - 1) + 12, t.rule);
        list.forEach((e, i) => {
          const top = y + i * row;
          label(ctx, d.times[i] || '', M, top + 2, { size: 28, weight: 800, color: i ? t.muted : t.accent, family: SANS });
          ctx.fillStyle = i ? t.second : t.accent; ctx.beginPath(); ctx.arc(M + 119.5, top + 18, 11, 0, 7); ctx.fill();
          const b = fit(e, { weight: 600, family: t.body, max: 33, min: 24, width: W - 170, height: row - 24, lines: 2, lh: 1.22 });
          text(ctx, b, M + 160, top, t.soft);
        });
      };
    },
  },
  manset: {
    label: 'Manşet', photo: 'backdrop',
    paint(t, d) {
      const a = side(d);
      const h = headline(t, d, { max: 112, min: 54, height: 500, lines: 6 });
      const sub = para(t, d.subtitle, { max: 32, min: 24 });
      return ctx => {
        const subY = FOOT - 50 - sub.height;
        const hY = subY - 54 - h.height;
        if (!d.photo && (t.motif !== 'sehir' || hY - 70 >= 360)) motif(ctx, t, d.city);
        kicker(ctx, t, d.concept, hY - 70, a);
        title(ctx, h, at(a), hY, t.ink, a);
        bar(ctx, a, subY - 28, 310, 6, t.accent);
        text(ctx, sub, at(a), subY, t.soft, a);
      };
    },
  },
  fotograf: {
    label: 'Tam fotoğraf', photo: 'backdrop',
    paint(t, d) {
      const a = side(d);
      const h = headline(t, d, { max: 84, min: 44, height: 300, lines: 4 });
      const sub = para(t, d.subtitle, { max: 28, min: 22 });
      return ctx => {
        const subY = FOOT - 36 - sub.height;
        const hY = subY - 28 - h.height;
        if (!d.photo) {
          ctx.fillStyle = alpha(t.accent, 0.2); ctx.fillRect(0, 120, SIZE, hY - 190);
          ctx.fillStyle = alpha(t.second, 0.35); ctx.beginPath(); ctx.arc(780, 330, 150, 0, 7); ctx.fill();
          ctx.fillStyle = alpha(t.accent, 0.45); ctx.beginPath(); ctx.moveTo(0, hY - 70); ctx.lineTo(340, 270); ctx.lineTo(700, hY - 70); ctx.fill();
        }
        const tagY = hY - 76;
        ctx.font = `700 28px ${SANS}`;
        const tw = Math.min(W, ctx.measureText(d.concept).width + 44);
        const tx = a === 'center' ? (SIZE - tw) / 2 : M;
        rect(ctx, tx, tagY, tw, 52, t.accent);
        label(ctx, d.concept, tx + 22, tagY + 11, { size: 28, weight: 700, color: on(t.accent), family: SANS, maxW: W - 44 });
        title(ctx, h, at(a), hY, t.ink, a);
        text(ctx, sub, at(a), subY, t.soft, a);
      };
    },
  },
  dergi: {
    label: 'Dergi', bare: true, defaults: { bg: '#EFE9DF', ink: '#141414', head: SERIF },
    paint(t, d) {
      const a = side(d, 'center');
      const mast = fit(d.concept, { weight: 700, family: t.head, max: 150, min: 64, lines: 1 });
      const entries = d.entries.slice(0, 3);
      const h = headline(t, d, { max: 86, min: 44, height: entries.length ? 270 : 420, lines: 5, width: W - 40 });
      return ctx => {
        label(ctx, d.brand, SIZE / 2, 62, { size: 26, weight: 700, color: t.accent, family: SANS, align: 'center', maxW: W });
        text(ctx, mast, SIZE / 2, 112 + (150 - mast.height) / 2, t.ink, 'center');
        rect(ctx, M, 292, W, 3, t.ink); rect(ctx, M, 302, W, 1, t.ink);
        const area = entries.length ? 300 + tall() : FOOT - 450;
        const y = 340 + Math.max(0, (area - h.height) / 2);
        title(ctx, h, at(a, M + 20, W - 40), y, t.ink, a);
        entries.forEach((e, i) => {
          const top = 668 + tall() + i * 82;
          rect(ctx, M, top, W, 1, t.rule);
          const b = fit(e, { weight: 400, family: t.body, max: 27, min: 22, lines: 2, height: 66, lh: 1.2, width: W });
          text(ctx, b, SIZE / 2, top + 10 + (66 - b.height) / 2, t.soft, 'center');
        });
        label(ctx, d.subtitle, SIZE / 2, FOOT - 46, { size: 24, weight: 500, color: t.accent, family: SANS, align: 'center', maxW: W });
      };
    },
  },
  gazete: {
    label: 'Gazete', bare: true, photo: 'own', defaults: { bg: '#FAF8F3', ink: '#111111', head: SERIF },
    paint(t, d) {
      const mast = fit(d.brand || d.concept, { weight: 700, family: SERIF, max: 76, min: 40, lines: 1 });
      const h = headline(t, d, { max: 82, min: 40, height: 270, lines: 4 });
      const a = side(d);
      return ctx => {
        rect(ctx, M, 48, W, 6, t.ink); rect(ctx, M, 60, W, 2, t.ink);
        text(ctx, mast, SIZE / 2, 78 + (80 - mast.height) / 2, t.ink, 'center');
        rect(ctx, M, 172, W, 2, t.ink);
        label(ctx, d.date, M, 186, { size: 22, weight: 500, color: t.muted, family: SANS, maxW: 560 });
        label(ctx, d.concept, SIZE - M, 186, { size: 22, weight: 700, color: t.accent, family: SANS, align: 'right', maxW: 320 });
        rect(ctx, M, 224, W, 2, t.ink);
        let y = title(ctx, h, at(a), 252, t.ink, a) + 28;
        rect(ctx, M, y, W, 1, t.rule);
        y += 26;
        const boxH = FOOT - 30 - y;
        const colW = (W - 36) / 2;
        const right = M + colW + 36;
        if (d.photo) { drawPhoto(ctx, d.photo, right, y, colW, boxH); credit(ctx, d.photo.credit, right + colW, y); }
        else { rect(ctx, right, y, colW, boxH, alpha(t.accent, 0.12)); motifBars(ctx, t, right, y, colW, boxH); }
        const items = d.entries.length ? d.entries : [d.lead || d.subtitle];
        let cy = y;
        for (const [i, e] of items.entries()) {
          const left = y + boxH - cy;
          if (left < 40) break;
          const b = fit(e, { weight: d.entries.length ? 600 : 400, family: t.body, max: 27, min: 27, width: colW, lines: d.entries.length ? 3 : 12, height: left, lh: 1.32 });
          if (i && b.height + 4 > left) break;
          text(ctx, b, M, cy, t.soft);
          cy += b.height + 30;
          if (i < items.length - 1 && cy < y + boxH - 40) rect(ctx, M, cy - 16, colW, 1, t.rule);
        }
      };
    },
  },
  rakam: {
    label: 'Büyük rakam',
    paint(t, d) {
      const a = side(d);
      const num = fit(d.number.value, { weight: 900, family: SANS, max: 400, min: 90, lines: 1, lh: 1 });
      const h = headline(t, d, { max: 68, min: 38, height: 270, lines: 4 });
      return ctx => {
        ctx.translate(0, tall() / 2);
        kicker(ctx, t, d.concept, 150, a);
        text(ctx, num, at(a), 190 + (380 - num.height) / 2, t.accent, a);
        label(ctx, d.number.caption, at(a), 576, { size: 30, weight: 600, color: t.muted, family: SANS, align: a, maxW: W });
        bar(ctx, a, 634, 160, 8, t.second);
        title(ctx, h, at(a), 668 + Math.max(0, (270 - h.height) / 2), t.ink, a);
      };
    },
  },
  blok: {
    label: 'Renk bloğu',
    paint(t, d) {
      const a = side(d);
      const h = headline(t, d, { max: 100, min: 50, height: 380, lines: 5 });
      const name = fit(d.concept, { weight: 900, family: t.head, max: 104, min: 54, lines: 1 });
      const sub = para(t, d.subtitle, { max: 30, min: 24 });
      return ctx => {
        const top = 130, bh = 330;
        ctx.fillStyle = t.accent;
        ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(SIZE, top); ctx.lineTo(SIZE, top + bh - (t.motif === 'egik' ? 90 : 0)); ctx.lineTo(0, top + bh); ctx.fill();
        text(ctx, name, at(a), top + 90, on(t.accent), a);
        label(ctx, d.line, at(a), top + 90 + name.height + 14, { size: 30, weight: 500, color: on(t.accent), family: SANS, align: a, maxW: W });
        title(ctx, h, at(a), top + bh + 50, t.ink, a);
        text(ctx, sub, at(a), FOOT - 40 - sub.height, t.soft, a);
      };
    },
  },
  editoryal: {
    label: 'Editoryal', defaults: { head: SERIF },
    paint(t, d) {
      const a = side(d, 'center');
      const h = headline(t, d, { max: 92, min: 48, width: W - 40, height: 440, lines: 6 });
      const sub = para(t, d.subtitle, { weight: 400, max: 30, min: 24, width: W - 120, lines: 3, lh: 1.4 });
      return ctx => {
        if (!d.photo && (t.motif === 'cerceve' || t.motif === 'kemer')) motif(ctx, t);
        const block = 70 + h.height + 80 + sub.height;
        let y = 130 + Math.max(0, (FOOT - 170 - block) / 2);
        label(ctx, d.concept, at(a), y, { size: 30, weight: 700, color: t.accent, family: t.head, align: a, maxW: W });
        y = title(ctx, h, at(a), y + 74, t.ink, a) + 36;
        bar(ctx, a, y, 180, 2, t.accent); bar(ctx, a, y + 8, 180, 2, t.second);
        text(ctx, sub, at(a), y + 44, t.soft, a);
      };
    },
  },
  dizin: {
    label: 'Başlık dizini', needsEntries: true,
    paint(t, d) {
      const a = side(d);
      const h = headline(t, d, { max: 74, min: 44, height: 190, lines: 3 });
      return ctx => {
        kicker(ctx, t, d.concept, 150, a);
        let y = title(ctx, h, at(a), 210, t.ink, a) + 40;
        rect(ctx, M, y, W, 4, t.ink);
        y += 26;
        const shown = d.entries.slice(0, 4);
        const row = (FOOT - 78 - y) / shown.length;
        shown.forEach((e, i) => {
          const b = fit(e, { weight: 600, family: t.body, max: 32, min: 24, width: W - 40, height: row - 20, lines: 2, lh: 1.25 });
          const top = y + i * row;
          rect(ctx, M, top + (row - b.height) / 2 - 4, 8, b.height, i % 2 ? t.second : t.accent);
          text(ctx, b, M + 34, top + (row - b.height) / 2 - 6, t.soft);
          if (i < shown.length - 1) rect(ctx, M, top + row - 6, W, 1, t.rule);
        });
        label(ctx, d.subtitle, M, FOOT - 48, { size: 26, weight: 500, color: t.muted, family: SANS, maxW: W });
      };
    },
  },
  poster: {
    label: 'Poster',
    paint(t, d) {
      const a = side(d);
      const h = headline(t, { ...d, upper: true }, { max: 160, min: 56, height: 640 + tall() * 0.8, lines: 9 });
      const sub = para(t, d.subtitle, { max: 28, min: 22 });
      return ctx => {
        kicker(ctx, t, d.concept, 150, a);
        title(ctx, h, at(a), 205 + Math.max(0, (FOOT - 342 - h.height) / 2), t.ink, a);
        rect(ctx, 0, FOOT - 112, SIZE, 112, t.accent);
        text(ctx, sub, at(a), FOOT - 56 - sub.height / 2, on(t.accent), a);
      };
    },
  },
  bolunmus: {
    label: 'İki sütun', bare: true, photo: 'own',
    paint(t, d) {
      const col = 340;
      const x = col + 56, width = SIZE - x - 56;
      const h = headline(t, d, { max: 82, min: 38, width, height: 540, lines: 8 });
      const sub = para(t, d.subtitle, { max: 27, min: 22, width, lines: 4 });
      const a = side(d);
      return ctx => {
        if (d.photo) drawPhoto(ctx, d.photo, 0, 10, col, FOOT - 10);
        if (d.photo?.credit) label(ctx, 'Fotoğraf: ' + d.photo.credit, x, FOOT - 30, { size: 18, weight: 600, color: t.muted, family: SANS, maxW: width });
        else {
          rect(ctx, 0, 10, col, FOOT - 10, t.accent);
          ctx.strokeStyle = alpha(on(t.accent), 0.22); ctx.lineWidth = 2;
          for (let r = 70; r < 420; r += 48) { ctx.beginPath(); ctx.arc(0, FOOT, r, -Math.PI / 2, 0); ctx.stroke(); }
        }
        if (d.brand) label(ctx, d.brand, x, 70, { size: 25, weight: 800, color: t.ink, family: SANS, maxW: width });
        label(ctx, d.concept, x, 160, { size: 30, weight: 700, color: t.accent, family: SANS, maxW: width });
        title(ctx, h, at(a, x, width), 218, t.ink, a);
        bar(ctx, a, FOOT - 62 - sub.height - 26, 130, 6, t.second, x, width);
        text(ctx, sub, at(a, x, width), FOOT - 62 - sub.height, t.soft, a);
      };
    },
  },
  cerceveli: {
    label: 'Kalın çerçeve', bare: true,
    paint(t, d) {
      const a = side(d, 'center');
      const h = headline(t, d, { max: 92, min: 44, width: W - 80, height: 450, lines: 6 });
      const sub = para(t, d.subtitle, { max: 28, min: 22, width: W - 80, lines: 3 });
      return ctx => {
        ctx.strokeStyle = t.accent; ctx.lineWidth = 28; ctx.strokeRect(44, 54, SIZE - 88, FOOT - 94);
        if (d.brand) label(ctx, d.brand, SIZE / 2, 118, { size: 28, weight: 800, color: t.ink, family: SANS, align: 'center', maxW: W - 80 });
        const block = 66 + h.height + 40 + sub.height;
        let y = 190 + Math.max(0, (FOOT - 362 - block) / 2);
        label(ctx, d.concept, at(a, M + 40, W - 80), y, { size: 30, weight: 700, color: t.accent, family: SANS, align: a, maxW: W - 80 });
        y = title(ctx, h, at(a, M + 40, W - 80), y + 66, t.ink, a) + 40;
        text(ctx, sub, at(a, M + 40, W - 80), y, t.soft, a);
      };
    },
  },
  sade: {
    label: 'Sade', photo: 'backdrop',
    paint(t, d) {
      const a = side(d);
      const h = headline(t, d, { max: 68, min: 38, width: W - 100, height: 340, lines: 5 });
      return ctx => {
        const y = FOOT - 120 - h.height;
        bar(ctx, a, y - 92, 14, 52, t.accent);
        title(ctx, h, at(a), y, t.ink, a);
        label(ctx, `${d.concept}  |  ${d.date}`, at(a), FOOT - 70, { size: 24, weight: 500, color: t.muted, family: SANS, align: a, maxW: W });
      };
    },
  },
  serit: {
    label: 'Çapraz şerit',
    paint(t, d) {
      const a = side(d);
      const h = headline(t, d, { max: 94, min: 46, height: 400, lines: 5 });
      const sub = para(t, d.subtitle, { max: 28, min: 22 });
      return ctx => {
        const poly = (color, y1, y2, thick) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, y1); ctx.lineTo(SIZE, y2); ctx.lineTo(SIZE, y2 + thick); ctx.lineTo(0, y1 + thick); ctx.fill(); };
        poly(t.accent, 330, 130, 150);
        poly(t.second, 492, 292, 34);
        ctx.save();
        ctx.translate(SIZE / 2, 305); ctx.rotate(-Math.atan(200 / SIZE));
        const c = fit(d.concept, { weight: 900, family: SANS, max: 80, min: 40, lines: 1, width: W - 60 });
        text(ctx, c, 0, -c.height / 2, on(t.accent), 'center');
        ctx.restore();
        const subY = FOOT - 40 - sub.height;
        title(ctx, h, at(a), Math.max(545, subY - 30 - h.height), t.ink, a);
        text(ctx, sub, at(a), subY, t.soft, a);
      };
    },
  },
};

function motifBars(ctx, t, x, y, w, h) {
  [0.35, 0.6, 0.45, 0.8, 0.62].forEach((k, i) => rect(ctx, x + 30 + i * ((w - 60) / 5), y + h - 24 - (h - 60) * k, (w - 60) / 5 - 16, (h - 60) * k, i === 3 ? t.accent : alpha(t.accent, 0.35)));
}

export function autoNumber(title, storyCount, coverage) {
  // Tarihteki gün ve yıl "öne çıkan rakam" sayılmaz.
  const plain = title.replace(/\d{1,2}\s(?:Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)/gi, ' ').replace(/\b20\d\d\b/g, ' ');
  const m = /(?:%\s?|yüzde\s)?\d+(?:[.,]\d+)*/i.exec(plain);
  if (m) return { value: m[0].replace(/yüzde\s/i, '%'), caption: 'Günün öne çıkan rakamı' };
  return storyCount > 1 ? { value: String(storyCount), caption: 'haber bu pakette' } : { value: String(coverage), caption: 'kaynakta yer aldı' };
}

export function resolveKey(t, d, variant) {
  let key = variant;
  if (variant === 'otomatik' || !COVERS[variant]) {
    if (d.photos.length >= 3 && d.entries.length > 1) key = 'kolaj';
    else if (d.photo) key = 'vitrin';
    else key = d.entries.length > 1 && t.cover === 'manset' ? 'dizin' : t.cover;
  }
  if (COVERS[key]?.needsEntries && !d.entries.length) key = 'manset'; // tek haberde dizin başlığı yineler
  if (COVERS[key]?.needsPhotos && d.photos.length < COVERS[key].needsPhotos) key = 'vitrin';
  return COVERS[key] ? key : 'manset';
}

/* o: kullanıcının kapak ayarları */
export function cover(t, data, variant, o = {}) {
  const key = resolveKey(t, data, variant);
  const c = COVERS[key];
  const d = { scale: 1, align: 'otomatik', upper: false, photos: [], times: [], ...data };
  if (!c.photo) d.photo = null;
  const def = c.defaults || {};
  const photo = d.photo;
  const own = { ...t };
  if (def.head) own.head = own.body = def.head;
  if (o.font === 'duz') own.head = own.body = SANS;
  if (o.font === 'serif') own.head = own.body = SERIF;
  const backdropPhoto = photo && c.photo === 'backdrop';
  const bg = o.bg || (backdropPhoto ? '#0A0D14' : def.bg);
  const ink = o.ink || (backdropPhoto ? '#FFFFFF' : o.bg ? on(o.bg) : def.ink);
  if (bg) own.bg = bg;
  if (ink) {
    own.ink = ink; own.soft = alpha(ink, 0.88); own.muted = alpha(ink, 0.66); own.rule = alpha(ink, 0.22);
    own.panel = alpha(ink, 0.08); own.light = luminance(own.bg) > 0.6;
  }
  if (o.accent) { own.accent = o.accent; if (own.second === o.accent) own.second = t.accent; }
  return {
    kind: 'kapak', title: d.title, design: key, bare: !!c.bare, theme: own, usedPhoto: !!d.photo,
    backdrop: backdropPhoto ? ctx => {
      drawPhoto(ctx, photo, 0, 0, SIZE, H);
      const dim = (photo.dim ?? 40) / 100;
      ctx.fillStyle = alpha(own.bg, dim); ctx.fillRect(0, 0, SIZE, H);
      const g = ctx.createLinearGradient(0, 300 + tall() * 0.6, 0, H);
      g.addColorStop(0, alpha(own.bg, 0)); g.addColorStop(1, alpha(own.bg, 0.92));
      ctx.fillStyle = g; ctx.fillRect(0, 300, SIZE, H - 300);
    } : null,
    paint: backdropPhoto ? (draw => ctx => { draw(ctx); credit(ctx, photo.credit, SIZE - M, 108); })(c.paint(own, d)) : c.paint(own, d),
  };
}
