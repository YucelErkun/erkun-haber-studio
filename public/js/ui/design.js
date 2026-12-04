/* Tasarım paneli: sekmeler, kapak galerisi, haber fotoğrafları, görünüm, filigran ve şablonlar */

import { SURFACES, ACCENTS, themeFor } from '../slides/themes.js';
import { COVERS, resolveKey } from '../slides/covers.js';
import { POSITIONS } from '../slides/watermark.js';
import { coverData, makeCover, metaFor, wire, toCanvas } from '../slides/compose.js';
import { setFormat } from '../slides/draw.js';
import { saveSettings, loadTemplates, saveTemplates } from '../data/store.js';
import { readImage, proxied } from '../data/images.js';
import { esc } from './news.js';

export const DEFAULTS = {
  mode: 'detayli', grouping: 'tek', density: 'ferah', quality: 1,
  surface: 'gece', accent: 'konsept', font: 'otomatik', brand: '', signature: '',
  sourceLine: true, pageNo: true, progressBar: true, countBiblio: false, highlight: true, swipeHint: true, extras: true, imageFormat: 'png', imageQuality: 92,
  cover: 'otomatik', coverScale: 100, coverAlign: 'otomatik', coverFont: 'otomatik', coverUpper: false,
  coverBg: '', coverInk: '', coverAccent: '', coverPhoto: true, photoDim: 35, photoZoom: 100, photoX: 50, photoY: 40, photoBright: 100, photoGray: false,
  format: 'kare',
  photoLayout: 'ust',
  wmType: 'yok', wmText: '', wmLogo: '', wmPos: 'orta', wmSize: 40, wmOpacity: 35, wmColor: '', wmScope: 'hepsi',
  closingOn: false, closingTitle: '', closing: 'Gündemi kaynağıyla birlikte takip edin.',
};

/* Slaytlara uygulamanın adı hiçbir yoldan girmez (eski kayıtlı ayarlar ve şablonlar dahil). */
export function scrub(obj) {
  for (const k of ['brand', 'signature', 'closingTitle', 'wmText', 'closing']) if (/erkun\s*haber/i.test(obj[k] || '')) obj[k] = k === 'closing' ? DEFAULTS.closing : '';
  // Logo filigranı kaldırıldı; eski kayıtlarda kalan logo kullanılmaz.
  if ('wmType' in obj && obj.wmType !== 'yazi' && obj.wmType !== 'yok') obj.wmType = 'yok';
  if ('wmLogo' in obj) obj.wmLogo = '';
  return obj;
}

/* Hazır görünümler: renk, yazı, kapak ve fotoğraf düzeni birlikte */
const RESET = { accent: 'konsept', font: 'otomatik', cover: 'otomatik', coverFont: 'otomatik', coverUpper: false, coverAlign: 'otomatik', coverScale: 100, coverBg: '', coverInk: '', coverAccent: '', photoLayout: 'ust' };
export const PRESETS = [
  { name: 'Gece', look: { surface: 'gece' } },
  { name: 'Fotoğraf öne', look: { surface: 'siyah', accent: 'kirmizi', cover: 'fotograf', photoLayout: 'tam' } },
  { name: 'Gazete', look: { surface: 'krem', accent: 'bordo', font: 'serif', cover: 'gazete' } },
  { name: 'Son dakika', look: { surface: 'siyah', accent: 'kirmizi', font: 'duz', cover: 'poster', coverUpper: true } },
  { name: 'Dergi', look: { surface: 'krem', accent: 'kobalt', font: 'serif', cover: 'dergi' } },
  { name: 'Lacivert', look: { surface: 'lacivert', accent: 'mavi', cover: 'vitrin' } },
  { name: 'Beyaz sade', look: { surface: 'beyaz', accent: 'kobalt', font: 'duz', cover: 'vitrin' } },
  { name: 'Bordo editoryal', look: { surface: 'bordo', accent: 'kirmizi', font: 'serif', cover: 'editoryal' } },
];

const LOOK = Object.keys(DEFAULTS).filter(k => !['mode', 'grouping', 'density', 'quality', 'format', 'imageFormat', 'imageQuality'].includes(k) && !k.startsWith('photo') || k === 'photoLayout');

export function createDesign({ settings, state, toast, refresh, context, photoOf }) {
  const $ = id => document.getElementById(id);
  const $$ = sel => [...document.querySelectorAll(sel)];
  let tab = 'kapak';

  function coverSlide(ctx, variant, s = settings) {
    setFormat(s.format);
    const t = themeFor(ctx.concept.id, s);
    const { data, conceptName } = coverData(t, ctx.stories, { ...ctx.info, settings: s });
    const slide = makeCover(t, data, s, variant);
    return { slide: wire(slide, t, metaFor(s, conceptName, ctx.info.newsDate || ctx.info.createdAt, 0, 6), s, null), data, t };
  }

  function paintPresets(ctx) {
    $('presetGrid').replaceChildren(...PRESETS.map((p, i) => {
      const s = { ...settings, ...RESET, ...p.look };
      const b = document.createElement('button');
      b.className = 'design';
      b.dataset.preset = i;
      b.append(toCanvas(coverSlide(ctx, s.cover, s).slide, 0.16), p.name);
      return b;
    }));
  }

  function paintGallery() {
    const ctx = context();
    if (!ctx) return;
    paintPresets(ctx);
    const { data, t } = coverSlide(ctx, settings.cover);
    const keys = ['otomatik', ...Object.keys(COVERS).filter(k => (!COVERS[k].needsEntries || data.entries.length) && (!COVERS[k].needsPhotos || data.photos.length >= COVERS[k].needsPhotos))];
    $('galleryGrid').replaceChildren(...keys.map(key => {
      const b = document.createElement('button');
      b.className = 'design';
      b.dataset.v = key;
      b.setAttribute('aria-pressed', settings.cover === key);
      b.append(toCanvas(coverSlide(ctx, key).slide, 0.16), key === 'otomatik' ? `Otomatik (${COVERS[resolveKey(t, data, key)].label})` : COVERS[key].label);
      return b;
    }));
  }

  function paint() { if (tab === 'kapak') paintGallery(); }

  function sync() {
    const t = themeFor(state.concept?.id || 'genel', settings);
    const fallback = { coverBg: t.bg, coverInk: t.ink, coverAccent: t.accent, wmColor: t.ink };
    $$('[data-setting]').forEach(el => {
      const key = el.dataset.setting;
      if (el.matches('.seg, .swatches')) [...el.children].forEach(b => b.setAttribute('aria-pressed', String(settings[key]) === b.dataset.v));
      else if (el.type === 'checkbox') el.checked = settings[key];
      else if (el.type === 'color') el.value = (settings[key] || fallback[key]).toLowerCase();
      else if (el !== document.activeElement) el.value = settings[key];
    });
    $('photoClear').hidden = !state.photo;
  }

  function syncTexts() {
    $$('[data-cover]').forEach(el => { el.value = state.coverText[el.dataset.cover] || ''; });
  }

  /* Haber başına başlık, açılış metni ve fotoğraf seçimi */
  function renderStories() {
    const stories = state.made?.stories || [];
    $('storyEdits').innerHTML = stories.map((s, n) => {
      const e = state.edits[s.id] || {};
      const chosen = photoOf(s);
      const opts = (s.images || []).map(im => `<button data-photo="${esc(im.url)}" aria-pressed="${chosen?.url === im.url}" style="background-image:url(&quot;${esc(proxied(im.url))}&quot;)" title="${esc(im.source)}" aria-label="${esc(im.source)} fotoğrafı"></button>`).join('');
      return `<div class="edit" data-id="${esc(s.id)}">
        <span class="n">Haber ${n + 1}: ${esc(s.sources.slice(0, 3).map(x => x.name).join(', '))}</span>
        <label class="field">Başlık<textarea data-e="title" rows="2" maxlength="200">${esc(e.title ?? s.title)}</textarea></label>
        <label class="field">Açılış metni<textarea data-e="lead" rows="3" maxlength="600" placeholder="Boşsa haberin ilk cümlelerinden seçilir">${esc(e.lead || '')}</textarea></label>
        <div class="field">Fotoğraf<div class="photos">${opts}
          ${e.own ? `<button data-photo="own" aria-pressed="${e.photo === 'own'}" style="background-image:url(&quot;${esc(e.own)}&quot;)" aria-label="Kendi fotoğrafınız"></button>` : ''}
          <button data-photo="none" aria-pressed="${!chosen}">Yok</button>
          <label class="filebtn">Yükle<input type="file" data-own accept="image/png,image/jpeg,image/webp"></label>
        </div></div>
        ${chosen ? `<label class="field">Fotoğraf künyesi<input type="text" data-e="credit" maxlength="60" value="${esc(e.credit ?? chosen.credit)}"></label>` : ''}
        ${!s.images?.length ? '<p class="hint">Bu haberin yayıncılarında fotoğraf bulunamadı.</p>' : ''}
      </div>`;
    }).join('');
  }

  function apply(changes) {
    Object.assign(settings, scrub({ ...changes }));
    if (!saveSettings(settings)) toast('Ayar bu oturum için geçerli; tarayıcıda yer kalmadı.', 'error');
    sync();
    refresh();
  }

  function renderTemplates() {
    const list = loadTemplates();
    $('tplList').innerHTML = list.length
      ? list.map((x, i) => `<div class="tpl"><b>${esc(x.name)}</b><button class="btn small" data-use="${i}">Uygula</button><button class="btn small ghost" data-drop="${i}">Sil</button></div>`).join('')
      : '<p class="hint">Beğendiğiniz görünümü adlandırıp kaydedin; renkler, kapak ve filigran birlikte saklanır.</p>';
  }

  async function upload(input, max, type, done) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    try { done(await readImage(file, max, type)); }
    catch (err) { toast(err.message || 'Görsel okunamadı.', 'error'); }
  }

  function showTab(name) {
    tab = name;
    $$('.tabs [data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === name));
    $$('.pane').forEach(p => { p.hidden = p.dataset.pane !== name; });
    if (name === 'haberler') renderStories();
    if (name === 'gorunum') renderTemplates();
    paint();
  }

  function bind() {
    $('surfaces').innerHTML = Object.entries(SURFACES).map(([id, s]) => `<button data-v="${id}" style="--s:${s.bg}" title="${s.label}" aria-label="${s.label}"></button>`).join('');
    const names = { konsept: 'Konsept rengi', kirmizi: 'Kırmızı', bordo: 'Bordo', mavi: 'Mavi', kobalt: 'Kobalt', turkuaz: 'Turkuaz' };
    $('accents').innerHTML = Object.entries(ACCENTS).map(([id, c]) => `<button data-v="${id}" class="${c ? '' : 'auto'}" style="--s:${c || 'transparent'}" title="${names[id]}" aria-label="${names[id]}"></button>`).join('');
    document.querySelector('[data-setting=wmPos]').replaceChildren(...Object.entries(POSITIONS).map(([v, l]) => new Option(l, v)));

    $$('.tabs [data-tab]').forEach(b => { b.onclick = () => showTab(b.dataset.tab); });

    $$('[data-setting]').forEach(el => {
      const key = el.dataset.setting;
      if (el.matches('.seg, .swatches')) el.onclick = e => {
        const b = e.target.closest('[data-v]');
        if (b) apply({ [key]: el.hasAttribute('data-number') ? Number(b.dataset.v) : b.dataset.v });
      };
      else el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', () => {
        const value = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
        apply({ [key]: value, ...(key === 'wmText' && value && settings.wmType === 'yok' ? { wmType: 'yazi' } : {}) });
      });
    });
    $$('[data-cover]').forEach(el => el.addEventListener('input', () => { state.coverText[el.dataset.cover] = el.value; refresh(); }));

    $('btnColorReset').onclick = () => apply({ coverBg: '', coverInk: '', coverAccent: '' });
    $('btnWmColor').onclick = () => apply({ wmColor: '' });
    $('photoFile').onchange = e => upload(e.target, 1600, 'image/jpeg', url => { state.photo = url; state.photoCredit = ''; sync(); refresh(); });
    $('photoClear').onclick = () => { state.photo = ''; state.photoCredit = ''; sync(); refresh(); };
    $('presetGrid').onclick = e => {
      const b = e.target.closest('[data-preset]');
      if (!b) return;
      apply({ ...RESET, ...PRESETS[+b.dataset.preset].look });
      toast(`"${PRESETS[+b.dataset.preset].name}" görünümü uygulandı.`);
    };

    $('galleryGrid').onclick = e => {
      const b = e.target.closest('.design');
      if (!b) return;
      $$('.design').forEach(x => x.setAttribute('aria-pressed', x === b));
      apply({ cover: b.dataset.v });
    };

    const edits = $('storyEdits');
    const entry = el => { const id = el.closest('.edit').dataset.id; return (state.edits[id] ||= {}); };
    edits.addEventListener('input', e => {
      const k = e.target.dataset.e;
      if (!k) return;
      entry(e.target)[k] = e.target.value;
      refresh();
    });
    edits.addEventListener('click', e => {
      const b = e.target.closest('[data-photo]');
      if (!b) return;
      const en = entry(b);
      en.photo = b.dataset.photo;
      delete en.credit;
      renderStories();
      refresh();
    });
    edits.addEventListener('change', e => {
      if (!e.target.matches('[data-own]')) return;
      const en = entry(e.target);
      upload(e.target, 1600, 'image/jpeg', url => { Object.assign(en, { own: url, photo: 'own', credit: '' }); renderStories(); refresh(); });
    });

    $('btnTpl').onclick = () => {
      const list = loadTemplates();
      const name = $('tplName').value.trim() || `Şablon ${list.length + 1}`;
      list.push({ name, look: Object.fromEntries(LOOK.map(k => [k, settings[k]])) });
      if (!saveTemplates(list)) return toast('Şablon kaydedilemedi; tarayıcıda yer kalmadı.', 'error');
      $('tplName').value = '';
      renderTemplates();
      toast(`"${name}" kaydedildi.`);
    };
    $('tplList').onclick = e => {
      const list = loadTemplates();
      if (e.target.dataset.use) apply(list[+e.target.dataset.use].look);
      if (e.target.dataset.drop) { list.splice(+e.target.dataset.drop, 1); saveTemplates(list); renderTemplates(); }
    };
    sync();
  }

  return { bind, sync, syncTexts, paint, renderStories, showTab, apply };
}
