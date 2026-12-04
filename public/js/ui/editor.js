/* Mini düzenleyici: fotoğraf masası, sayfa üzerinde fotoğraf kaydırma/yakınlaştırma, başlık düzenleme, sayfa sırası */

import { toCanvas } from '../slides/compose.js';
import { COVERS } from '../slides/covers.js';
import { SIZE, CANVAS_H, PAD } from '../slides/draw.js';
import { readImage, proxied } from '../data/images.js';
import { esc } from './news.js';

const LOOK_KEYS = ['photoX', 'photoY', 'photoZoom', 'photoDim', 'photoBright', 'photoGray', 'cover', 'photoLayout', 'coverPhoto'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createEditor({ state, settings, toast, apply, refresh, packages }) {
  const $ = id => document.getElementById(id);
  let p = 0, key = null, sel = null, deskPick = null;
  const history = [], future = [];

  /* ---------- Geçmiş ---------- */
  const snapshot = () => JSON.stringify({
    coverText: state.coverText, edits: state.edits, slideEdits: state.slideEdits, order: state.order,
    hidden: [...state.hidden], photo: state.photo, photoCredit: state.photoCredit,
    look: Object.fromEntries(LOOK_KEYS.map(k => [k, settings[k]])),
  });
  function restore(json) {
    const s = JSON.parse(json);
    Object.assign(state, { coverText: s.coverText, edits: s.edits, slideEdits: s.slideEdits, order: s.order, hidden: new Set(s.hidden), photo: s.photo, photoCredit: s.photoCredit });
    apply(s.look, true);
  }
  function remember() {
    const now = snapshot();
    if (history[history.length - 1] !== now) { history.push(now); if (history.length > 60) history.shift(); future.length = 0; }
    buttons();
  }
  function reset() { history.length = 0; future.length = 0; history.push(snapshot()); buttons(); }
  function commit() { refresh(); remember(); }
  function undo() { if (history.length < 2) return; future.push(history.pop()); restore(history[history.length - 1]); sel = null; buttons(); }
  function redo() { if (!future.length) return; const s = future.pop(); history.push(s); restore(s); sel = null; buttons(); }
  function buttons() { $('edUndo').disabled = history.length < 2; $('edRedo').disabled = !future.length; }

  /* ---------- Yardımcılar ---------- */
  const pkg = () => packages()[p] || packages()[0];
  const slides = () => pkg()?.slides || [];
  const index = () => Math.max(0, slides().findIndex(s => s.key === key));
  const slide = () => slides()[index()];
  const storyOf = target => target?.startsWith('story:') ? state.made.stories.find(s => s.id === target.slice(6)) : null;
  const edit = id => (state.edits[id] ||= {});

  function toSlide(e) {
    const r = $('edCanvas').getBoundingClientRect();
    const k = r.width / SIZE;
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k - PAD, k };
  }
  function hit(pt) {
    const regions = slide()?.regions || [];
    for (let i = regions.length - 1; i >= 0; i--) {
      const g = regions[i];
      if (g.type === 'photo' && !g.p?.target) continue;
      if (pt.x >= g.x - 12 && pt.x <= g.x + g.w + 12 && pt.y >= g.y - 12 && pt.y <= g.y + g.h + 12) return g;
    }
    return null;
  }

  /* ---------- Çizim ---------- */
  function paintSlide() {
    const s = slide();
    if (!s) return;
    toCanvas(s, 1, $('edCanvas'));
    $('edCanvasWrap').style.aspectRatio = `${SIZE} / ${CANVAS_H}`;
    $('edCanvasWrap').style.setProperty('--r', SIZE / CANVAS_H);
    outline();
  }
  function outline() {
    const box = $('edSel');
    // Seçili öğe yeniden çizimden sonra güncel bölgeden bulunur.
    if (sel) {
      const regions = slide()?.regions || [];
      sel.region = sel.type === 'title' ? regions.find(g => g.type === 'title') : regions.find(g => g.type === 'photo' && g.p?.target === sel.target) || sel.region;
    }
    if (!sel?.region) { box.hidden = true; return; }
    const r = $('edCanvas').getBoundingClientRect();
    const k = r.width / SIZE;
    const g = sel.region;
    Object.assign(box.style, { left: `${g.x * k}px`, top: `${(g.y + PAD) * k}px`, width: `${g.w * k}px`, height: `${g.h * k}px` });
    box.dataset.kind = sel.type === 'title' ? 'Başlık' : 'Fotoğraf';
    box.hidden = false;
  }

  function strip() {
    const list = slides();
    $('edStrip').replaceChildren(...list.map((s, i) => {
      const b = document.createElement('button');
      b.className = 'edthumb';
      b.draggable = i > 0;
      b.dataset.key = s.key;
      b.setAttribute('aria-current', s.key === key);
      b.setAttribute('aria-label', `Sayfa ${i + 1}`);
      b.append(toCanvas(s, 0.1), String(i + 1));
      b.onclick = () => { key = s.key; sel = null; draw(); };
      return b;
    }));
  }

  function desk() {
    const stories = state.made?.stories || [];
    const groups = stories.map((s, n) => ({ title: `${n + 1}. ${s.title}`, items: (s.images || []).map(im => ({ id: im.url, src: proxied(im.url), url: im.url, credit: im.source })) })).filter(g => g.items.length);
    if (state.deskOwn.length) groups.unshift({ title: 'Eklediğiniz fotoğraflar', items: state.deskOwn });
    state.deskItems = new Map(groups.flatMap(g => g.items).map(i => [i.id, i]));
    $('deskList').innerHTML = groups.length ? groups.map(g => `<div class="deskgroup"><h3>${esc(g.title)}</h3><div class="deskgrid">${g.items.map(i =>
      `<button class="deskitem" draggable="true" data-id="${esc(i.id)}" aria-pressed="${deskPick === i.id}" title="${esc(i.credit || 'Kendi fotoğrafınız')}"><img src="${esc(i.src)}" alt="" loading="lazy"><span>${esc(i.credit || 'Sizin')}</span></button>`).join('')}</div></div>`).join('')
      : '<p class="hint">Seçtiğiniz haberlerde fotoğraf bulunamadı. Kendi fotoğrafınızı ekleyebilirsiniz.</p>';
  }

  /* ---------- Ayar paneli ---------- */
  function props() {
    const s = slide();
    if (!s) { $('edProps').innerHTML = ''; return; }
    const i = index(), n = slides().length;
    const pickBtn = deskPick ? `<button class="btn accent" data-act="place">Seçili fotoğrafı bu sayfaya koy</button>` : '';
    let html = '';
    if (sel?.type === 'title') {
      const e = state.slideEdits[s.key] || {};
      const cover = s.kind === 'kapak';
      const story = storyOf(s.target);
      const textVal = cover ? (state.coverText.title || s.title) : story ? (state.edits[story.id]?.title || story.title) : s.title;
      html = `<h2>Başlık</h2>
        <label class="field">Metin<textarea data-p="text" rows="3" maxlength="200">${esc(textVal)}</textarea></label>
        ${cover ? `<label class="field">Alt yazı<input type="text" data-p="subtitle" maxlength="120" value="${esc(state.coverText.subtitle || '')}" placeholder="Boşsa tarih ve kaynak sayısı"></label>
        <label class="field">Üst etiket<input type="text" data-p="tag" maxlength="32" value="${esc(state.coverText.tag || '')}" placeholder="Konu adı"></label>` : ''}
        <label class="field">Boyut <output>${e.scale || 100}%</output><input type="range" data-p="scale" min="60" max="140" step="5" value="${e.scale || 100}"></label>
        <label class="field">Dikey konum <output>${e.dy || 0}</output><input type="range" data-p="dy" min="-400" max="400" step="10" value="${e.dy || 0}"></label>
        <div class="colors"><label>Renk<input type="color" data-p="color" value="${esc(e.color || '#ffffff')}"></label><button class="btn small ghost" data-act="colorReset">Temaya dön</button></div>
        <p class="hint">Başlığı sayfa üzerinde yukarı aşağı sürükleyerek de taşıyabilirsiniz.</p>`;
    } else if (sel?.type === 'photo') {
      const ph = sel.region.p;
      const cover = ph.target === 'cover';
      const story = storyOf(ph.target);
      const layoutUst = !cover && settings.photoLayout === 'ust' && (s.kind === 'haber' || s.kind === 'ozet');
      html = `<h2>Fotoğraf</h2>
        ${pickBtn}
        <label class="field">Yakınlaştır <output>${Math.round(ph.zoom ?? 100)}%</output><input type="range" data-p="zoom" min="100" max="300" step="5" value="${Math.round(ph.zoom ?? 100)}"></label>
        <div class="pair"><label class="field">Yatay<input type="range" data-p="fx" min="0" max="100" value="${Math.round(ph.fx ?? 50)}"></label>
        <label class="field">Dikey<input type="range" data-p="fy" min="0" max="100" value="${Math.round(ph.fy ?? 40)}"></label></div>
        <label class="field">Parlaklık <output>${ph.bright ?? 100}%</output><input type="range" data-p="bright" min="60" max="140" step="5" value="${ph.bright ?? 100}"></label>
        ${cover ? `<label class="field">Karartma <output>${ph.dim ?? 35}%</output><input type="range" data-p="dim" min="0" max="85" value="${ph.dim ?? 35}"></label>` : ''}
        ${layoutUst ? `<label class="field">Fotoğraf yüksekliği<input type="range" data-p="ph" min="260" max="${Math.round(SIZE * 0.8 + (CANVAS_H - 1080))}" step="10" value="${state.edits[story.id]?.ph || sel.region.h}"></label>` : ''}
        <label class="check"><input type="checkbox" data-p="gray" ${ph.gray ? 'checked' : ''}> Siyah-beyaz</label>
        <label class="field">Fotoğraf künyesi<input type="text" data-p="credit" maxlength="60" value="${esc(ph.credit || '')}" placeholder="Fotoğraf sahibi ya da ajans"></label>
        <button class="btn small ghost" data-act="photoReset">Kırpmayı sıfırla</button>
        <button class="btn small ghost" data-act="photoRemove">Fotoğrafı kaldır</button>`;
    } else {
      html = `<h2>Sayfa ${i + 1} / ${n}</h2>
        ${pickBtn}
        <p class="hint">Düzenlemek için sayfadaki fotoğrafa ya da başlığa dokunun.</p>
        <div class="row"><button class="btn small" data-act="left" ${i < 2 ? 'disabled' : ''}>Sola taşı</button><button class="btn small" data-act="right" ${i < 1 || i === n - 1 ? 'disabled' : ''}>Sağa taşı</button></div>
        ${i ? '<button class="btn small ghost" data-act="remove">Sayfayı paketten çıkar</button>' : ''}
        <button class="btn small ghost" data-act="pageReset">Sayfayı varsayılana döndür</button>`;
    }
    $('edProps').innerHTML = html;
  }

  function draw() {
    const list = slides();
    if (!list.length) return;
    if (!list.some(s => s.key === key)) key = list[Math.min(list.length - 1, Math.max(0, index()))].key;
    $('edInfo').textContent = `Sayfa ${index() + 1} / ${list.length}`;
    $('edPrev').disabled = index() === 0;
    $('edNext').disabled = index() === list.length - 1;
    paintSlide();
    strip();
    props();
  }

  /* ---------- Değişiklikleri kalıcı yapma ---------- */
  function savePhoto(ph) {
    if (ph.target === 'cover') {
      apply({ photoX: Math.round(ph.fx ?? 50), photoY: Math.round(ph.fy ?? 40), photoZoom: Math.round(ph.zoom ?? 100), photoDim: ph.dim ?? 35, photoBright: ph.bright ?? 100, photoGray: !!ph.gray }, true);
    } else {
      const story = storyOf(ph.target);
      if (story) Object.assign(edit(story.id), { fx: Math.round(ph.fx ?? 50), fy: Math.round(ph.fy ?? 40), zoom: Math.round(ph.zoom ?? 100), bright: ph.bright ?? 100, gray: !!ph.gray });
    }
    commit();
  }

  function place(item, target) {
    if (!item) return;
    if (!target) { toast('Bu sayfaya fotoğraf eklenmez. Kapak ya da haber sayfası seçin.', 'error'); return; }
    if (target === 'cover') {
      state.photo = item.src;
      state.photoCredit = item.credit || '';
      const design = slide()?.design;
      // Kapak tasarımı fotoğraf kullanmıyorsa fotoğraflı bir tasarıma geçilir.
      if (design && !COVERS[design]?.photo) { apply({ cover: 'vitrin', coverPhoto: true }, true); toast('Kapak, fotoğraflı "Vitrin" tasarımına geçirildi.'); }
      apply({ photoX: 50, photoY: 40, photoZoom: 100 }, true);
    } else {
      const story = storyOf(target);
      if (!story) return;
      const e = edit(story.id);
      for (const k of ['fx', 'fy', 'zoom']) delete e[k];
      Object.assign(e, item.own ? { photo: 'own', own: item.src, credit: '' } : { photo: item.url, photoSource: item.credit, credit: item.credit });
      if (settings.photoLayout === 'yok') apply({ photoLayout: 'ust' }, true);
    }
    deskPick = null;
    desk();
    commit();
  }

  /* ---------- Sayfa üzerinde sürükleme ---------- */
  const pointers = new Map();
  let drag = null;
  function bindCanvas() {
    const el = $('edHit');
    el.addEventListener('pointerdown', e => {
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && drag?.region?.type === 'photo') {
        const [a, b] = [...pointers.values()];
        drag.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom: drag.region.p.zoom ?? 100 };
        return;
      }
      const pt = toSlide(e);
      const g = hit(pt);
      drag = { start: pt, region: g, moved: false };
      if (g?.type === 'photo') Object.assign(drag, { fx: g.p.fx ?? 50, fy: g.p.fy ?? 40 });
      if (g?.type === 'title') drag.dy = state.slideEdits[slide().key]?.dy || 0;
    });
    el.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId) || !drag) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = drag.region;
      if (drag.pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        g.p.zoom = clamp(Math.round(drag.pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / drag.pinch.d), 100, 300);
        drag.moved = true;
        paintSlide();
        return;
      }
      const pt = toSlide(e);
      const dx = pt.x - drag.start.x, dy = pt.y - drag.start.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      if (g?.type === 'photo') {
        if (g.ox > 1) g.p.fx = clamp(drag.fx - dx / g.ox * 100, 0, 100);
        if (g.oy > 1) g.p.fy = clamp(drag.fy - dy / g.oy * 100, 0, 100);
        sel = { type: 'photo', target: g.p.target, region: g };
        paintSlide();
      } else if (g?.type === 'title') {
        const e2 = (state.slideEdits[slide().key] ||= {});
        e2.dy = Math.round((drag.dy + dy) / 10) * 10;
        sel = { type: 'title', region: g };
        paintSlide();
      }
    });
    const end = e => {
      pointers.delete(e.pointerId);
      if (pointers.size || !drag) return;
      const g = drag.region;
      if (!drag.moved) sel = g ? { type: g.type, target: g.p?.target, region: g } : null;
      else if (g?.type === 'photo') savePhoto(g.p);
      else if (g?.type === 'title') commit();
      drag = null;
      outline();
      props();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', e => {
      const g = hit(toSlide(e));
      if (g?.type !== 'photo') return;
      e.preventDefault();
      g.p.zoom = clamp((g.p.zoom ?? 100) + (e.deltaY < 0 ? 5 : -5), 100, 300);
      sel = { type: 'photo', target: g.p.target, region: g };
      paintSlide();
      clearTimeout(bindCanvas.t);
      bindCanvas.t = setTimeout(() => { savePhoto(g.p); props(); }, 350);
    }, { passive: false });
    // Masadan sürükleyip bırakma
    el.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/ehs-foto')) e.preventDefault(); });
    el.addEventListener('drop', e => {
      const id = e.dataTransfer.getData('text/ehs-foto');
      if (!id) return;
      e.preventDefault();
      const g = hit(toSlide(e));
      place(state.deskItems.get(id), g?.type === 'photo' ? g.p.target : slide()?.target);
    });
  }

  /* ---------- Panel olayları ---------- */
  function bindProps() {
    const panel = $('edProps');
    let t;
    panel.addEventListener('input', e => {
      const k = e.target.dataset.p;
      if (!k) return;
      const s = slide();
      const out = e.target.closest('label')?.querySelector('output');
      if (out) out.textContent = e.target.value + (['scale', 'zoom', 'bright', 'dim'].includes(k) ? '%' : '');
      if (sel?.type === 'title') {
        const story = storyOf(s.target);
        if (k === 'text') { if (s.kind === 'kapak') state.coverText.title = e.target.value; else if (story) edit(story.id).title = e.target.value; }
        else if (k === 'subtitle' || k === 'tag') state.coverText[k] = e.target.value;
        else (state.slideEdits[s.key] ||= {})[k] = k === 'color' ? e.target.value : Number(e.target.value);
        if (k === 'scale' || k === 'dy' || k === 'color') paintSlide();
        clearTimeout(t); t = setTimeout(commit, 250);
      } else if (sel?.type === 'photo') {
        const ph = sel.region.p;
        if (k === 'credit') {
          if (ph.target === 'cover') state.photoCredit = e.target.value; else edit(storyOf(ph.target).id).credit = e.target.value;
          ph.credit = e.target.value;
        } else if (k === 'ph') edit(storyOf(ph.target).id).ph = Number(e.target.value);
        else ph[k] = k === 'gray' ? e.target.checked : Number(e.target.value);
        paintSlide();
        clearTimeout(t); t = setTimeout(() => (k === 'credit' || k === 'ph' ? commit() : savePhoto(ph)), 250);
      }
    });
    panel.addEventListener('click', e => {
      const act = e.target.dataset.act;
      if (!act) return;
      const s = slide();
      const list = slides();
      if (act === 'place') place(state.deskItems.get(deskPick), sel?.type === 'photo' ? sel.region.p.target : s.target);
      if (act === 'colorReset') { delete state.slideEdits[s.key]?.color; commit(); }
      if (act === 'photoReset') { const ph = sel.region.p; Object.assign(ph, { fx: 50, fy: 40, zoom: 100, bright: 100, gray: false }); savePhoto(ph); }
      if (act === 'photoRemove') {
        const ph = sel.region.p;
        if (ph.target === 'cover') { if (state.photo) { state.photo = ''; state.photoCredit = ''; } else apply({ coverPhoto: false }, true); }
        else edit(storyOf(ph.target).id).photo = 'none';
        sel = null;
        commit();
      }
      if (act === 'left' || act === 'right') {
        const keys = list.map(x => x.key);
        const i = keys.indexOf(s.key), j = act === 'left' ? i - 1 : i + 1;
        if (j < 1 || j >= keys.length) return;
        [keys[i], keys[j]] = [keys[j], keys[i]];
        state.order = keys.slice(1);
        commit();
      }
      if (act === 'remove') { state.hidden.add(s.key); key = list[index() - 1]?.key; commit(); toast('Sayfa paketten çıkarıldı. Geri almak için "Geri al" düğmesine basın.'); }
      if (act === 'pageReset') {
        delete state.slideEdits[s.key];
        if (s.kind === 'kapak') { state.coverText = {}; state.photo = ''; state.photoCredit = ''; apply({ photoX: 50, photoY: 40, photoZoom: 100, photoBright: 100, photoGray: false }, true); }
        else { const story = storyOf(s.target); if (story) for (const k of ['title', 'fx', 'fy', 'zoom', 'bright', 'gray', 'ph']) delete state.edits[story.id]?.[k]; }
        sel = null;
        commit();
      }
    });
  }

  function bind() {
    bindCanvas();
    bindProps();
    $('edUndo').onclick = undo;
    $('edRedo').onclick = redo;
    $('edPrev').onclick = () => { key = slides()[index() - 1]?.key ?? key; sel = null; draw(); };
    $('edNext').onclick = () => { key = slides()[index() + 1]?.key ?? key; sel = null; draw(); };
    document.addEventListener('keydown', e => {
      if (document.querySelector('.view[data-view="duzenle"]').hidden || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      if (e.key === 'Escape') { sel = null; outline(); props(); }
    });
    // Masa
    $('deskList').addEventListener('dragstart', e => {
      const b = e.target.closest('.deskitem');
      if (b) { e.dataTransfer.setData('text/ehs-foto', b.dataset.id); e.dataTransfer.effectAllowed = 'copy'; }
    });
    $('deskList').addEventListener('click', e => {
      const b = e.target.closest('.deskitem');
      if (!b) return;
      deskPick = deskPick === b.dataset.id ? null : b.dataset.id;
      document.querySelectorAll('.deskitem').forEach(x => x.setAttribute('aria-pressed', x.dataset.id === deskPick));
      props();
      if (deskPick && matchMedia('(max-width: 860px)').matches) $('edProps').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    $('deskList').addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.closest('.deskitem')?.remove(); }, true);
    $('deskFile').onchange = async e => {
      for (const file of [...e.target.files].slice(0, 12)) {
        try { state.deskOwn.push({ id: `own-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, src: await readImage(file, 1800, 'image/jpeg'), own: true, credit: '' }); }
        catch (err) { toast(err.message, 'error'); }
      }
      e.target.value = '';
      desk();
    };
    // Sayfa sırası: sürükle bırak
    let dragKey = null;
    $('edStrip').addEventListener('dragstart', e => { dragKey = e.target.closest('.edthumb')?.dataset.key; });
    $('edStrip').addEventListener('dragover', e => { if (dragKey) e.preventDefault(); });
    $('edStrip').addEventListener('drop', e => {
      const over = e.target.closest('.edthumb');
      if (!dragKey || !over) return;
      e.preventDefault();
      const keys = slides().map(s => s.key).slice(1).filter(k => k !== dragKey);
      const at = keys.indexOf(over.dataset.key);
      keys.splice(at < 0 ? 0 : at, 0, dragKey);
      state.order = keys;
      dragKey = null;
      commit();
    });
    window.addEventListener('resize', () => outline());
  }

  return {
    bind,
    /* Düzenleyici açılırken: istenen sayfa seçilir, masa doldurulur */
    open(pkgIndex = 0, slideKey) {
      p = pkgIndex;
      key = slideKey || slides()[0]?.key;
      sel = null;
      if (!history.length) reset();
      desk();
      draw();
    },
    draw,
    reset,
  };
}
