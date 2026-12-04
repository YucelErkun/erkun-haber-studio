/* Büyük önizleme, küçük resimler (sayfa çıkarma) ve büyütme penceresi */

import { toCanvas } from '../slides/compose.js';

const $ = id => document.getElementById(id);

export function createPreview({ onRemove } = {}) {
  let packages = [], p = 0, i = 0;
  const current = () => packages[p];

  function draw() {
    const pkg = current();
    if (!pkg) return;
    toCanvas(pkg.slides[i], 1, $('canvas'));
    const r = $('canvas').width / $('canvas').height;
    $('stageCanvas').style.setProperty('--r', r);
    $('pageInfo').textContent = `${i + 1} / ${pkg.slides.length}`;
    $('btnPrev').disabled = i === 0;
    $('btnNext').disabled = i === pkg.slides.length - 1;
    [...$('thumbs').children].forEach((t, n) => t.firstChild.setAttribute('aria-current', n === i));
    $('thumbs').children[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if ($('zoom').open) zoomDraw();
  }

  function zoomDraw() {
    $('zoomImg').src = $('canvas').toDataURL();
    $('zoomInfo').textContent = $('pageInfo').textContent;
  }

  function thumbs() {
    $('thumbs').replaceChildren(...(current()?.slides || []).map((slide, n) => {
      const wrap = document.createElement('div');
      wrap.className = 'thumb';
      const b = document.createElement('button');
      b.setAttribute('aria-label', `Sayfa ${n + 1}`);
      b.append(toCanvas(slide, 0.14));
      b.onclick = () => go(n);
      wrap.append(b);
      if (n) {
        const x = document.createElement('button');
        x.className = 'x';
        x.textContent = '×';
        x.title = 'Bu sayfayı paketten çıkar';
        x.setAttribute('aria-label', `Sayfa ${n + 1}: paketten çıkar`);
        x.onclick = () => onRemove?.(slide.key);
        wrap.append(x);
      }
      return wrap;
    }));
  }

  function go(n) {
    if (!current()) return;
    i = Math.max(0, Math.min(current().slides.length - 1, n));
    draw();
  }

  function show(list, keep = false) {
    packages = list;
    p = keep ? Math.min(p, Math.max(0, list.length - 1)) : 0;
    i = keep && current() ? Math.min(i, current().slides.length - 1) : 0;
    $('pkgSelect').hidden = list.length < 2;
    $('pkgSelect').replaceChildren(...list.map((pkg, n) => new Option(`${n + 1}. ${pkg.title}`, n)));
    $('pkgSelect').value = p;
    thumbs();
    draw();
  }

  function open(pi, si) { p = pi; i = si; $('pkgSelect').value = p; thumbs(); draw(); $('zoom').showModal(); zoomDraw(); }

  $('btnPrev').onclick = () => go(i - 1);
  $('btnNext').onclick = () => go(i + 1);
  $('pkgSelect').onchange = e => { p = +e.target.value; i = 0; thumbs(); draw(); };
  // Parmakla yana kaydırınca sayfa değişir; dokununca büyür.
  let sx = null, swiped = false;
  $('stageCanvas').addEventListener('pointerdown', e => { sx = e.clientX; swiped = false; });
  $('stageCanvas').addEventListener('pointerup', e => {
    if (sx !== null && Math.abs(e.clientX - sx) > 40) { swiped = true; go(i + (e.clientX < sx ? 1 : -1)); }
    sx = null;
  });
  $('stageCanvas').onclick = () => { if (swiped) return; $('zoom').showModal(); zoomDraw(); };
  $('zoom').querySelectorAll('[data-step]').forEach(b => { b.onclick = () => go(i + +b.dataset.step); });
  document.addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    if (document.querySelector('.view[data-view="tasarim"]').hidden && !$('zoom').open) return;
    if (e.key === 'ArrowRight') go(i + 1);
    if (e.key === 'ArrowLeft') go(i - 1);
  });

  return { show, open, current, index: () => i, packageIndex: () => p };
}
