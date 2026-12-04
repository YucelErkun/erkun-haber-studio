/* Tuval yardımcıları ve ortak slayt çerçevesi (1080 × 1080) */

/* Genişlik her zaman 1080. Yükseklik biçime göre değişir: kare 1080, dikey (4:5) 1350, hikâye (9:16) 1920.
   Hikâyede üstte ve altta 150 piksellik güvenli boşluk bırakılır; yerleşim 1620 yükseklikte yapılır. */
export const SIZE = 1080;
export const M = 84;
export const W = SIZE - 2 * M;
export const FORMATS = { kare: { h: 1080, pad: 0 }, dikey: { h: 1350, pad: 0 }, hikaye: { h: 1920, pad: 150 } };
export let H = 1080;
export let CANVAS_H = 1080;
export let PAD = 0;
export let FOOT = 982;
export function setFormat(name) {
  const f = FORMATS[name] || FORMATS.kare;
  CANVAS_H = f.h; PAD = f.pad; H = f.h - 2 * f.pad; FOOT = H - 98;
}
/* Kare düzen için yazılmış dikey ölçüleri uzun biçimlere uyarlar */
export const tall = () => H - 1080;

let measurer;
export const measureCtx = () => (measurer ||= document.createElement('canvas').getContext('2d'));

export const font = (weight, size, family) => `${weight} ${Math.round(size)}px ${family}`;

export function wrap(ctx, text, maxW) {
  const lines = [];
  let line = '';
  for (let word of String(text || '').replace(/[ \t\r\n]+/g, ' ').trim().split(' ')) {
    while (ctx.measureText(word).width > maxW && word.length > 1) {
      let cut = word.length - 1;
      while (cut > 1 && ctx.measureText(word.slice(0, cut)).width > maxW) cut--;
      if (line) { lines.push(line); line = ''; }
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width <= maxW) line = next;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

export function ellipsize(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}

/* Verilen alana sığan en büyük punto. Hiç sığmazsa en küçük puntoda satır sınırlanır. */
export function fit(text, { weight, family, max, min, width = W, height = Infinity, lines = 99, lh = 1.12 }) {
  const ctx = measureCtx();
  for (let size = max; size >= min; size -= 2) {
    ctx.font = font(weight, size, family);
    // Sözcük ortadan bölünmesin: en uzun sözcük de satıra sığmalı.
    if (String(text).split(/[ \t\r\n]+/).some(w => ctx.measureText(w).width > width)) continue;
    const l = wrap(ctx, text, width);
    if (l.length <= lines && l.length * size * lh <= height) return { size, lines: l, lh: size * lh, height: l.length * size * lh, font: ctx.font };
  }
  ctx.font = font(weight, min, family);
  const all = wrap(ctx, text, width);
  const room = Math.max(1, Math.min(lines, Math.floor(height / (min * lh))));
  const l = all.slice(0, room);
  const cut = all.length > room;
  if (cut) l[room - 1] = ellipsize(ctx, l[room - 1] + ' …', width);
  return { size: min, lines: l, lh: min * lh, height: l.length * min * lh, font: ctx.font, cut };
}

export function text(ctx, block, x, y, color, align = 'left') {
  ctx.font = block.font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  block.lines.forEach((line, i) => ctx.fillText(line, x, y + i * block.lh + (block.lh - block.size) / 2));
  ctx.textAlign = 'left';
  return y + block.height;
}

export function label(ctx, str, x, y, { size = 24, weight = 600, color, family, align = 'left', maxW, spacing = 0 }) {
  ctx.font = font(weight, size, family);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  const out = maxW ? ellipsize(ctx, str, maxW) : str;
  ctx.fillText(out, x, y);
  const width = ctx.measureText(out).width;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
  return width;
}

export function rect(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }

export function alpha(hex, a) {
  const [r, g, b] = hex.slice(1).match(/../g).map(v => parseInt(v, 16));
  return `rgba(${r},${g},${b},${a})`;
}

/* Yaygınlık göstergesi: haberin kaç yayında geçtiği */
export function ticks(ctx, theme, n, x, y, max = 8) {
  for (let i = 0; i < max; i++) rect(ctx, x + i * 18, y, 10, 30, i < n ? theme.accent : theme.rule);
  return max * 18;
}

export function motif(ctx, t, word) {
  ctx.save();
  const a = t.light ? 0.1 : 0.16;
  if (t.motif === 'nokta') {
    ctx.fillStyle = alpha(t.accent, a * 2);
    for (let x = 640; x < 1080; x += 34) for (let y = 120; y < 520; y += 34) {
      const k = (x - 640) / 440 * (1 - (y - 120) / 400);
      if (k > 0.04) { ctx.beginPath(); ctx.arc(x, y, 1 + 3.2 * k, 0, 7); ctx.fill(); }
    }
  } else if (t.motif === 'egik') {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = alpha(i === 1 ? t.second : t.accent, a * (1.5 - i * 0.35));
      ctx.beginPath();
      const x = 760 + i * 120;
      ctx.moveTo(x + 150, 0); ctx.lineTo(x + 220, 0); ctx.lineTo(x - 40, 520); ctx.lineTo(x - 110, 520); ctx.fill();
    }
  } else if (t.motif === 'sutun') {
    [150, 230, 190, 310, 270, 400].forEach((h, i) => rect(ctx, 700 + i * 52, 520 - h, 30, h, alpha(i === 5 ? t.accent : t.second, i === 5 ? a * 1.8 : a)));
  } else if (t.motif === 'halka') {
    ctx.lineWidth = 2;
    for (let r = 90; r < 560; r += 52) { ctx.strokeStyle = alpha(t.accent, a * 1.8 * (1 - r / 620)); ctx.beginPath(); ctx.arc(1010, 150, r, 0, 7); ctx.stroke(); }
  } else if (t.motif === 'kemer') {
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) { const r = 90 + i * 46; ctx.strokeStyle = alpha(i % 2 ? t.second : t.accent, a * 1.7); ctx.beginPath(); ctx.arc(880, 460, r, Math.PI, 0); ctx.stroke(); }
  } else if (t.motif === 'cerceve') {
    ctx.strokeStyle = t.rule; ctx.lineWidth = 2; ctx.strokeRect(40, 40, 1000, 1000);
  } else if (t.motif === 'sehir' && word) {
    const b = fit(word.toLocaleUpperCase('tr'), { weight: 900, family: '"EHS Sans"', max: 300, min: 100, width: 1040, lines: 1 });
    ctx.font = b.font; ctx.strokeStyle = alpha(t.accent, a * 2.2); ctx.lineWidth = 2; ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic'; ctx.strokeText(b.lines[0], 1050, 330);
  }
  ctx.restore();
}

/* Fotoğrafı verilen alana kırparak yerleştirir. p: { img, fx, fy, zoom } */
export function drawPhoto(ctx, p, x, y, w, h) {
  const { img, fx = 50, fy = 40, zoom = 100, bright = 100, gray = false } = p;
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight) * (zoom / 100);
  const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (bright !== 100 || gray) ctx.filter = `brightness(${bright}%) grayscale(${gray ? 1 : 0})`;
  ctx.drawImage(img, x - (iw - w) * (fx / 100), y - (ih - h) * (fy / 100), iw, ih);
  ctx.restore();
  // Düzenleyici fotoğrafın yerini ve kaydırma payını bilir.
  ctx.__regions?.push({ type: 'photo', x, y, w, h, ox: iw - w, oy: ih - h, p });
}

/* Başlıktaki sayılar ve yüzdeler vurgu rengiyle yazılır */
const HOT = /^[“"(]?(%?\d[\d.,]*%?|yüzde)[\p{L}'’]*[”").,:;!?]*$/u;
function highlighted(ctx, block, color, hot, align) {
  ctx.font = block.font;
  ctx.textAlign = 'left';
  const space = ctx.measureText(' ').width;
  block.lines.forEach((line, i) => {
    const words = line.split(' ');
    const widths = words.map(w => ctx.measureText(w).width);
    const total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
    let x = align === 'center' ? -total / 2 : align === 'right' ? -total : 0;
    const y = i * block.lh + (block.lh - block.size) / 2;
    words.forEach((w, j) => {
      const isHot = HOT.test(w) || (j > 0 && /^yüzde$/i.test(words[j - 1]) && /^\d/.test(w));
      ctx.fillStyle = isHot ? hot : color;
      ctx.fillText(w, x, y);
      x += widths[j] + space;
    });
  });
}

/* Başlık: kullanıcının bu sayfa için verdiği konum, boyut ve renk uygulanır */
export function title(ctx, block, x, y, color, align = 'left') {
  const e = ctx.__edit || {};
  const dy = Number(e.dy) || 0, k = (Number(e.scale) || 100) / 100;
  ctx.save();
  ctx.translate(x, y + dy);
  ctx.scale(k, k);
  if (ctx.__hl) highlighted(ctx, block, e.color || color, ctx.__hl, align);
  else text(ctx, block, 0, 0, e.color || color, align);
  ctx.restore();
  ctx.font = block.font;
  const wmax = Math.max(...block.lines.map(l => ctx.measureText(l).width)) * k;
  const x0 = align === 'center' ? x - wmax / 2 : align === 'right' ? x - wmax : x;
  ctx.__regions?.push({ type: 'title', x: x0, y: y + dy, w: wmax, h: block.height * k });
  return y + dy + block.height * k;
}

/* Fotoğraf künyesi: fotoğrafın sağ üst köşesinde küçük etiket */
export function credit(ctx, str, right, top) {
  if (!str) return;
  ctx.save();
  ctx.font = font(600, 18, '"EHS Sans"');
  const text = 'Fotoğraf: ' + str;
  const w = Math.min(520, ctx.measureText(text).width + 24);
  ctx.fillStyle = 'rgba(5,8,14,.72)';
  ctx.fillRect(right - w, top, w, 34);
  ctx.restore();
  label(ctx, text, right - 12, top + 8, { size: 18, weight: 600, color: '#FFFFFF', family: '"EHS Sans"', align: 'right', maxW: w - 24 });
}

/* Zemin, ilerleme çizgisi, üst satır ve kaynak satırı. Slaytlarda uygulama adı yer almaz. */
export function frame(ctx, t, meta) {
  rect(ctx, 0, 0, SIZE, H, t.bg);
  meta.backdrop?.(ctx);
  ctx.textBaseline = 'top';
  const { index, total } = meta;
  const gap = total > 40 ? 2 : 6;
  const seg = (SIZE - gap * (total - 1)) / total;
  if (meta.progress && !meta.uncounted) for (let i = 0; i < total; i++) rect(ctx, i * (seg + gap), 0, seg, 10, i === index ? t.accent : i < index ? t.second : t.rule);

  if (!meta.bare) {
    const lead = meta.brand || meta.concept;
    rect(ctx, M, 66, 16, 16, t.accent);
    label(ctx, lead, M + 30, 61, { size: 25, weight: 800, color: t.ink, family: '"EHS Sans"', maxW: 560 });
    label(ctx, meta.brand ? meta.concept : meta.shortDate, SIZE - M, 62, { size: 23, weight: 500, color: t.muted, family: '"EHS Sans"', align: 'right', maxW: 340 });
  }
  rect(ctx, M, FOOT, W, 2, t.rule);
  let pw = 0;
  if (meta.swipe) {
    // Kapakta sayfa numarası yerine "Kaydır" işareti: kaydırma oranını artırır.
    const tw = label(ctx, 'Kaydır', SIZE - M - 46, FOOT + 22, { size: 24, weight: 800, color: t.accent, family: '"EHS Sans"', align: 'right' });
    ctx.strokeStyle = t.accent; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(SIZE - M - 32, FOOT + 35); ctx.lineTo(SIZE - M, FOOT + 35); ctx.moveTo(SIZE - M - 12, FOOT + 25); ctx.lineTo(SIZE - M, FOOT + 35); ctx.lineTo(SIZE - M - 12, FOOT + 45); ctx.stroke();
    pw = tw + 46;
  } else if (meta.pageNo && !meta.uncounted) pw = label(ctx, `${index + 1} / ${total}`, SIZE - M, FOOT + 24, { size: 22, weight: 700, color: t.ink, family: '"EHS Sans"', align: 'right' });
  const left = meta.sourceLine || meta.date;
  let room = W - pw - 40;
  if (meta.signature) room -= label(ctx, meta.signature, SIZE - M - pw - (pw ? 30 : 0), FOOT + 24, { size: 22, weight: 600, color: t.muted, family: '"EHS Sans"', align: 'right', maxW: 260 }) + 30;
  label(ctx, left, M, FOOT + 24, { size: 22, weight: 500, color: t.muted, family: '"EHS Sans"', maxW: room });
}
