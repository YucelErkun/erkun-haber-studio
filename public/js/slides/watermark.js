/* Kullanıcının filigranı: yazı ya da logo */

import { SIZE, H, FOOT, M, font, measureCtx } from './draw.js';

export const POSITIONS = {
  'sol-ust': 'Sol üst', 'orta-ust': 'Üst orta', 'sag-ust': 'Sağ üst',
  'sol-orta': 'Sol orta', orta: 'Tam orta', 'sag-orta': 'Sağ orta',
  'sol-alt': 'Sol alt', 'orta-alt': 'Alt orta', 'sag-alt': 'Sağ alt',
  doseme: 'Tüm sayfaya çapraz',
};

export function watermark(ctx, s, logo, theme, isCover) {
  if (s.wmType !== 'yazi' || (s.wmScope === 'kapak' && !isCover) || (s.wmScope === 'ic' && isCover)) return;
  const size = Number(s.wmSize) || 40;
  let w, h, draw;
  {
    const str = String(s.wmText || '').trim();
    if (!str) return;
    const m = measureCtx();
    m.font = font(800, size, '"EHS Sans"');
    const k = Math.min(1, (SIZE - 2 * M) / m.measureText(str).width);
    const px = size * k;
    m.font = font(800, px, '"EHS Sans"');
    w = m.measureText(str).width; h = px;
    draw = (x, y) => { ctx.font = font(800, px, '"EHS Sans"'); ctx.fillStyle = s.wmColor || theme.ink; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillText(str, x, y); };
  }
  ctx.save();
  ctx.globalAlpha = Math.min(100, Math.max(3, Number(s.wmOpacity) || 30)) / 100;
  if (s.wmPos === 'doseme') {
    ctx.translate(SIZE / 2, H / 2);
    ctx.rotate(-Math.PI / 6);
    const sx = w + Math.max(90, size * 2), sy = h + Math.max(130, size * 2.5);
    for (let row = 0, y = -H; y < H; y += sy, row++) for (let x = -SIZE - (row % 2) * sx / 2; x < SIZE; x += sx) draw(x, y);
  } else {
    const pos = POSITIONS[s.wmPos] ? s.wmPos : 'sag-alt';
    const x = pos.startsWith('sol') ? M : pos.startsWith('sag') ? SIZE - M - w : (SIZE - w) / 2;
    const y = pos.endsWith('ust') ? 112 : pos.endsWith('alt') ? FOOT - 24 - h : (H - h) / 2;
    draw(x, y);
  }
  ctx.restore();
}
