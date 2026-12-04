/* Uygulama akışı: 1 Konu → 2 Haberler → 3 Tasarım → 4 İndir */

import * as api from './data/api.js';
import { loadSettings, saveSettings, savePackage, deletePackage, listPackages } from './data/store.js';
import { createDesign, DEFAULTS, scrub } from './ui/design.js';
import { loadImage, proxied } from './data/images.js';
import { compose, loadFonts, toCanvas } from './slides/compose.js';
import { themeFor } from './slides/themes.js';
import { CANVAS_H } from './slides/draw.js';
import { exportPng, exportPdf, exportZip, exportImages, sourcesText, captionText, download } from './export/export.js';
import { renderNews, visible, watchWords, esc, safeUrl, ago } from './ui/news.js';
import { createPreview } from './ui/preview.js';
import { createEditor } from './ui/editor.js';

const $ = id => document.getElementById(id);
const $$ = sel => [...document.querySelectorAll(sel)];

const settings = scrub(loadSettings(DEFAULTS));
saveSettings(settings);

const state = {
  step: 'konu', concepts: new Map(), groups: [], concept: null, edition: defaultEdition(), items: [], scanned: false, loading: false,
  scanDate: null, scanEdition: null, selection: new Set(), made: null, packages: [], busy: false,
  photo: '', photoCredit: '', coverText: {}, edits: {}, hidden: new Set(), loaded: null,
  slideEdits: {}, order: [], deskOwn: [], deskItems: new Map(),
};

function defaultEdition(h = new Date().getHours()) { return h < 13 ? 'sabah' : h >= 18 ? 'aksam' : 'gunluk'; }

/* ---------------- Geri bildirim ---------------- */
function toast(message, type = 'info') {
  const el = Object.assign(document.createElement('div'), { className: `toast ${type}`, textContent: message });
  $('toasts').append(el);
  setTimeout(() => el.remove(), 4500);
}
const status = text => { $('status').textContent = text; };
function progress(value) {
  $('progress').hidden = value === null;
  if (value !== null) $('progress').firstElementChild.style.width = `${Math.round(value * 100)}%`;
}

async function task(label, fn) {
  if (state.busy) return;
  state.busy = true;
  status(label);
  progress(0.08);
  buttons();
  try { await fn(); }
  catch (err) { console.error(err); status(err.message); toast(err.message, 'error'); }
  finally { state.busy = false; state.loading = false; progress(null); buttons(); if (state.step === 'haber') list(); }
}

function buttons() {
  const made = state.packages.length > 0;
  $('btnAuto').disabled = state.busy;
  $('btnRescan').disabled = state.busy || !state.concept;
  $('btnGenerate').disabled = state.busy || !state.selection.size;
  const fmt = { png: 'PNG', jpg: 'JPG', webp: 'WEBP' }[settings.imageFormat] || 'PNG';
  $('btnImages').textContent = `Görselleri indir (${fmt})`;
  $('btnPng').textContent = `Bu sayfayı ${fmt} indir`;
  $('qualityWrap').hidden = settings.imageFormat === 'png' || !settings.imageFormat;
  $('qualityOut').textContent = `${settings.imageQuality}%`;
  ['btnPdf', 'btnZip', 'btnPng', 'btnImages', 'btnToExport'].forEach(id => { $(id).disabled = state.busy || !made; });
  const allowed = { konu: true, haber: !!state.concept, tasarim: made, duzenle: made, indir: made };
  const order = ['konu', 'haber', 'tasarim', 'duzenle', 'indir'];
  $$('.steps button').forEach(b => {
    b.disabled = state.busy || !allowed[b.dataset.step];
    b.classList.toggle('done', order.indexOf(b.dataset.step) < order.indexOf(state.step) && allowed[b.dataset.step]);
  });
}

/* ---------------- Adımlar ---------------- */
function go(step) {
  state.step = step;
  $$('.view').forEach(v => { v.hidden = v.dataset.view !== step; });
  $$('.steps button').forEach(b => (b.dataset.step === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
  if (step === 'haber') list();
  if (step === 'tasarim') { preview.show(state.packages, true); design.paint(); }
  if (step === 'duzenle') editor.open(preview.packageIndex(), preview.current()?.slides[preview.index()]?.key);
  if (step === 'indir') { renderExport(); $('btnShare').hidden = !canShareFiles(); }
  buttons();
  window.scrollTo(0, 0);
}

/* ---------------- 1. Konu ---------------- */
function renderConcepts() {
  const lines = { ankara: 'Başkentten haberler', istanbul: 'Şehrin gündemi', izmir: 'Ege ve körfez', antalya: 'Akdeniz ve turizm', genel: 'Günün toplam akışı', 'ozel-dosya': 'Derinlemesine haber dosyaları', 'son-dakika': 'Gelişen haberler, anında', turkiye: 'Ülke gündemi', populer: 'Büyük yayınların öne çıkardıkları' };
  $('conceptList').innerHTML = state.groups.map(g => `<div class="group"><h2>${esc(g.label)}</h2><div class="tiles">${[...state.concepts.values()].filter(c => c.group === g.id)
    .map(c => { const t = themeFor(c.id, { surface: 'gece' }); return `<button class="tile" data-id="${c.id}" style="--c:${t.accent}"><b>${esc(c.label)}</b><span>${esc(lines[c.id] || t.line || '')}</span></button>`; }).join('')}</div></div>`).join('');
}

function chooseConcept(id) {
  const changed = state.concept?.id !== id;
  state.concept = state.concepts.get(id);
  $('conceptTitle').textContent = state.concept.label;
  $('intlWrap').hidden = !['teknoloji', 'spor'].includes(id);
  if (changed) {
    Object.assign(state, { items: [], scanned: false });
    state.selection.clear();
    $('fCategory').value = '';
    $('sourceHealth').hidden = true;
  }
}

/* ---------------- 2. Haberler ---------------- */
const filters = () => ({ search: $('fSearch').value.trim(), category: $('fCategory').value, sort: $('fSort').value, multi: $('fMulti').checked, watch: watchWords($('fWatch').value) });
const shown = () => visible(state.items, filters());

function list() {
  renderNews($('newsList'), { items: state.items, shown: shown(), selection: state.selection, scanned: state.scanned, loading: state.loading });
  tray();
}

function tray() {
  const n = state.selection.size;
  $('selCount').textContent = n ? `${n} haber seçildi` : 'Haber seçilmedi';
  $('btnGenerate').textContent = n > 1 ? `${n} haberden slayt hazırla` : 'Slaytları hazırla';
  $('btnGenerate').disabled = state.busy || !n;
}

function scanOptions() {
  const time = $('fTime').value;
  const bulletin = state.concept.group === 'bulten';
  if (time === 'date' && !$('fDate').value) throw new Error('Önce bir gün seçin.');
  return {
    concept: state.concept.id,
    hours: time && time !== 'date' ? Number(time) : undefined,
    date: time === 'date' ? $('fDate').value : undefined,
    edition: bulletin && !time ? state.edition : undefined,
    international: !$('intlWrap').hidden && $('international').checked,
  };
}

async function runScan() {
  const options = scanOptions();
  state.loading = true;
  state.items = [];
  state.selection.clear();
  if (state.step !== 'haber') go('haber'); else list();
  progress(0.35);
  const result = await api.scan(options);
  Object.assign(state, {
    items: result.items, scanned: true, loading: false,
    scanDate: options.date ? Date.parse(`${options.date}T12:00:00+03:00`) : null,
    scanEdition: options.edition || null,
  });
  const categories = [...new Set(result.items.map(i => i.category))].sort((a, b) => a.localeCompare(b, 'tr'));
  $('fCategory').replaceChildren(new Option('Tüm kategoriler', ''), ...categories.map(c => new Option(c, c)));

  const { feeds, feedsOk, raw, failed } = result.stats;
  $('sourceHealth').hidden = false;
  $('sourceHealth').innerHTML = `<details><summary>${raw} haber tarandı, ${result.items.length} başlıkta toplandı. ${feedsOk}/${feeds} kaynak yanıt verdi.</summary>${failed.length ? `<ul>${failed.map(f => `<li>${esc(f.source)}: ${esc(f.reason)}</li>`).join('')}</ul>` : '<ul><li>Tüm kaynaklara ulaşıldı.</li></ul>'}</details>`;
  if (!feedsOk && !result.items.length) throw new Error('Hiçbir kaynağa ulaşılamadı. İnternet bağlantınızı kontrol edip yeniden tarayın.');
  status(feedsOk ? `${result.items.length} haber hazır. Kullanmak istediklerinizi seçin.` : 'Kaynaklara ulaşılamadı; daha önce kaydedilen haberler gösteriliyor.');
  list();
  $('newsList').scrollTop = 0;
}

function selectTop(n = Math.max(1, Number($('topN').value) || 1)) {
  state.selection.clear();
  const pool = shown();
  if (state.concept?.group !== 'bulten') pool.slice(0, n).forEach(s => state.selection.add(s.id));
  else {
    // Bültende tek bir kategori listeyi doldurmasın; fotoğraflı haberler öne alınır.
    const cap = Math.max(2, Math.ceil(n / 3));
    const count = {};
    const ranked = [...pool.slice(0, n * 3)].sort((a, b) => (b.images?.length ? 4 : 0) + b.popularity - ((a.images?.length ? 4 : 0) + a.popularity));
    for (const s of ranked) {
      if (state.selection.size >= n) break;
      if ((count[s.category] || 0) >= cap) continue;
      count[s.category] = (count[s.category] || 0) + 1;
      state.selection.add(s.id);
    }
    for (const s of pool) { if (state.selection.size >= n) break; state.selection.add(s.id); }
  }
  list();
}

/* ---------------- 3. Tasarım ---------------- */

/* Haberin kullanılacak fotoğrafı: kullanıcı seçimi, yoksa ilk haber fotoğrafı */
function photoOf(s) {
  const e = state.edits[s.id] || {};
  if (e.photo === 'none') return null;
  if (e.photo === 'own' && e.own) return { src: e.own, url: '', credit: e.credit ?? '', own: true };
  // Masadan başka bir haberin fotoğrafı da seçilebilir.
  if (e.photo && e.photo !== 'own' && !s.images?.some(i => i.url === e.photo)) return { src: proxied(e.photo), url: e.photo, credit: e.credit ?? e.photoSource ?? '' };
  const pick = (e.photo && s.images?.find(i => i.url === e.photo)) || s.images?.[0];
  return pick ? { src: proxied(pick.url), url: pick.url, credit: e.credit ?? pick.source } : null;
}

/* Düzenlemeler uygulanmış haberler */
function prepared() {
  return state.made.stories.map(s => {
    const e = state.edits[s.id] || {};
    const p = photoOf(s);
    return { ...s, title: e.title?.trim() || s.title, customLead: e.lead || '', photoCredit: p?.credit || '', photoUrl: p?.url || '' };
  });
}

async function loadAll() {
  const stories = new Map();
  await Promise.all(state.made.stories.map(async s => {
    const p = photoOf(s);
    if (!p) return;
    const img = await loadImage(p.src);
    // Küçük ya da yüklenemeyen görselde yazılı düzen kullanılır.
    const e = state.edits[s.id] || {};
    if (img && (p.own || img.naturalWidth >= 400)) stories.set(s.id, { img, credit: p.credit, fx: e.fx ?? 50, fy: e.fy ?? 40, zoom: e.zoom ?? 100, bright: e.bright ?? 100, gray: !!e.gray, ph: e.ph, target: `story:${s.id}` });
  }));
  return { photo: await loadImage(state.photo), photoCredit: state.photoCredit, logo: null, stories };
}

function info(images) {
  return { ...state.made, settings, images, coverText: state.coverText, hidden: state.hidden, order: state.order, slideEdits: state.slideEdits };
}

async function rebuild(keep = true) {
  if (!state.made) return;
  state.loaded = await loadAll();
  state.packages = compose(prepared(), info(state.loaded));
  preview.show(state.packages, keep);
  const removed = state.packages.reduce((n, p) => n + p.removed, 0);
  $('btnRestore').hidden = !removed;
  $('btnRestore').textContent = `Çıkarılan ${removed} sayfayı geri getir`;
  if (state.step === 'duzenle') editor.draw();
}

async function generate() {
  const chosen = visible(state.items, { search: '', category: '', multi: false, sort: $('fSort').value }).filter(s => state.selection.has(s.id));
  if (!chosen.length) return;
  status('Haber metinleri ve fotoğraflar kaynaklardan alınıyor');
  progress(0.35);
  try { await api.withText(chosen); }
  catch (err) { toast(`Tam metin alınamadı, kaynak özetleri kullanılıyor. (${err.message})`, 'error'); }
  progress(0.7);
  await loadFonts();
  Object.assign(state, { coverText: {}, edits: {}, hidden: new Set(), photo: '', photoCredit: '', slideEdits: {}, order: [], deskOwn: [] });
  state.made = { stories: structuredClone(chosen), concept: state.concept, edition: state.scanEdition, createdAt: Date.now(), newsDate: state.scanDate };
  design.syncTexts();
  design.sync();
  await rebuild(false);
  editor.reset();
  go('tasarim');
  design.renderStories();
  const pages = state.packages.reduce((n, p) => n + p.slides.length, 0);
  status(`${state.packages.length > 1 ? `${state.packages.length} paket` : 'Paket'} hazır: ${pages} sayfa.`);
  await archivePackage().catch(err => console.warn('Arşive yazılamadı', err));
}

async function archivePackage() {
  const first = state.packages[0];
  await savePackage({
    id: String(state.made.createdAt), ...state.made, settings: { ...settings }, photo: state.photo,
    coverText: { ...state.coverText }, edits: structuredClone(state.edits), hidden: [...state.hidden],
    slideEdits: structuredClone(state.slideEdits), order: [...state.order], photoCredit: state.photoCredit,
    title: state.packages.length > 1 ? `${state.packages.length} ayrı paket: ${first.title}` : first.title,
    pages: state.packages.reduce((n, p) => n + p.slides.length, 0),
    thumb: toCanvas(first.slides[0], 0.2).toDataURL('image/jpeg', 0.85),
  });
}

let timer, queue = Promise.resolve();
function refresh() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    queue = queue.then(async () => { await rebuild(); buttons(); design.paint(); }).catch(err => { console.error(err); toast('Tasarım uygulanamadı.', 'error'); });
  }, 160);
}

/* ---------------- 4. İndir ---------------- */
function renderExport() {
  const pkgs = state.packages;
  if (!pkgs.length) return;
  const pages = pkgs.reduce((n, p) => n + p.slides.length, 0);
  $('exportTitle').textContent = pkgs.length > 1 ? `${pkgs.length} ayrı paket` : pkgs[0].title;
  $('exportInfo').textContent = `${pages} sayfa, ${1080 * settings.quality} × ${CANVAS_H * settings.quality} piksel. Büyütmek için sayfaya tıklayın.`;
  $('pageGrid').replaceChildren(...pkgs.flatMap((p, pi) => p.slides.map((slide, si) => {
    const b = document.createElement('button');
    b.append(toCanvas(slide, 0.2), `${pkgs.length > 1 ? `${pi + 1}.` : ''}${si + 1}. ${label(slide)}`);
    b.onclick = () => preview.open(pi, si);
    return b;
  })));
  $('caption').value = captionText(pkgs);
  const stories = pkgs.flatMap(p => p.stories);
  $('sourcesBody').innerHTML = stories.map(s => `<div class="bib"><b>${esc(s.title)}</b>${s.sources.map(x => `<a href="${safeUrl(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)}: ${esc(x.title)}</a>`).join('')}${s.photoCredit ? `<span class="hint">Fotoğraf: ${esc(s.photoCredit)}</span>` : ''}</div>`).join('');
}
const KINDS = { rakam: 'Rakam', alinti: 'Alıntı', kapak: 'Kapak', icindekiler: 'Kısaca', ozet: 'Özet', haber: 'Haber', detay: 'Detay', rakamlar: 'Rakamlar', basliklar: 'Başlıklar', kaynakca: 'Kaynakça', kapanis: 'Kapanış' };
const label = s => KINDS[s.kind] || 'Sayfa';

/* ---------------- Telefonda paylaşım ---------------- */
const blobOf = canvas => new Promise(ok => canvas.toBlob(ok, 'image/png'));
async function share() {
  const pkg = state.packages[preview.packageIndex()] || state.packages[0];
  const files = [];
  for (let i = 0; i < pkg.slides.length; i++) {
    files.push(new File([await blobOf(toCanvas(pkg.slides[i], settings.quality))], `${String(i + 1).padStart(2, '0')}.png`, { type: 'image/png' }));
    progress((i + 1) / pkg.slides.length);
  }
  try { await navigator.share({ files, title: pkg.title, text: captionText([pkg]) }); }
  catch (err) { if (err.name !== 'AbortError') throw new Error('Paylaşım açılamadı. ZIP indirip paylaşabilirsiniz.'); }
}
const canShareFiles = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'a.png', { type: 'image/png' })] }); } catch { return false; } };

/* ---------------- Arşiv ---------------- */
async function showArchive() {
  let records = [];
  try { records = await listPackages(); }
  catch { toast('Bu tarayıcıda arşiv kullanılamıyor.', 'error'); return; }
  $('archiveBody').innerHTML = records.length ? records.map(r => `
    <div class="saved" data-id="${esc(r.id)}">
      <img src="${esc(r.thumb)}" alt="">
      <div><b>${esc(r.title)}</b><p>${esc(r.concept.label)}, ${r.pages} sayfa, ${ago(r.createdAt)}</p></div>
      <div class="actions"><button class="btn small primary" data-act="open">Aç</button><button class="btn small" data-act="delete">Sil</button></div>
    </div>`).join('') : '<div class="blank"><h2>Arşiv boş</h2><p>Hazırladığınız her paket burada saklanır.</p></div>';
  $('archiveBody').onclick = async e => {
    const act = e.target.dataset.act;
    if (!act) return;
    const row = e.target.closest('.saved');
    const record = records.find(r => r.id === row.dataset.id);
    if (act === 'delete') { await deletePackage(record.id); row.remove(); return; }
    await loadFonts();
    Object.assign(settings, DEFAULTS, scrub({ ...record.settings }));
    Object.assign(state, { photo: record.photo || '', photoCredit: record.photoCredit || '', coverText: record.coverText || {}, edits: record.edits || {}, hidden: new Set(record.hidden || []), slideEdits: record.slideEdits || {}, order: record.order || [], deskOwn: [] });
    state.made = { stories: record.stories, concept: record.concept, edition: record.edition, createdAt: record.createdAt, newsDate: record.newsDate };
    if (!state.concept) state.concept = record.concept;
    design.syncTexts();
    design.sync();
    await rebuild(false);
    editor.reset();
    $('archive').close();
    go('tasarim');
    design.renderStories();
    status(`Arşivden açıldı: ${record.title}`);
  };
  $('archive').showModal();
}

/* ---------------- Bağlantılar ---------------- */
const preview = createPreview({ onRemove: key => { state.hidden.add(key); refresh(); toast('Sayfa paketten çıkarıldı.'); } });
const editor = createEditor({
  state, settings, toast, refresh,
  apply: changes => design.apply(changes),
  packages: () => state.packages,
});
const design = createDesign({
  settings, state, toast, refresh, photoOf,
  context: () => state.made && state.loaded ? { concept: state.made.concept, stories: settings.grouping === 'ayri' ? prepared().slice(0, 1) : prepared(), info: info(state.loaded) } : null,
});

function bind() {
  $$('.steps button').forEach(b => { b.onclick = () => go(b.dataset.step); });
  $('conceptList').onclick = e => {
    const b = e.target.closest('.tile');
    if (!b || state.busy) return;
    chooseConcept(b.dataset.id);
    task('Kaynaklar taranıyor', runScan);
  };
  $('editions').onclick = e => {
    if (!e.target.dataset.v) return;
    state.edition = e.target.dataset.v;
    $$('#editions button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === state.edition));
  };
  $$('#editions button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === state.edition));
  $('btnAuto').onclick = () => task('Bülten hazırlanıyor', async () => {
    chooseConcept('genel');
    $('fTime').value = '';
    await runScan();
    selectTop(8);
    await generate();
  });

  $('btnBack').onclick = () => go('konu');
  $('btnRescan').onclick = () => task('Kaynaklar taranıyor', runScan);
  $('btnGenerate').onclick = () => task('Slaytlar hazırlanıyor', generate);
  $('btnTop').onclick = () => selectTop();
  $('btnNone').onclick = () => { state.selection.clear(); list(); };

  const toggle = card => {
    if (!card || state.busy || card.classList.contains('skeleton')) return;
    const { id } = card.dataset;
    if (state.selection.has(id)) state.selection.delete(id); else state.selection.add(id);
    list();
  };
  $('newsList').addEventListener('click', e => { if (!e.target.closest('details, a')) toggle(e.target.closest('.story')); });
  $('newsList').addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && e.target.matches('.story')) { e.preventDefault(); toggle(e.target); } });
  $('newsList').addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.closest('.ph')?.classList.add('none'); }, true);
  ['fSearch', 'fCategory', 'fSort', 'fMulti'].forEach(id => $(id).addEventListener(id === 'fSearch' ? 'input' : 'change', list));
  $('fTime').onchange = () => {
    $('fDate').hidden = $('fTime').value !== 'date';
    if (state.scanned && $('fTime').value !== 'date') task('Kaynaklar taranıyor', runScan);
  };
  $('fDate').onchange = () => { if (state.scanned && $('fDate').value) task('Kaynaklar taranıyor', runScan); };
  $('international').onchange = () => { if (state.scanned) task('Kaynaklar taranıyor', runScan); };
  $('fDate').max = new Date().toLocaleDateString('sv-SE');
  $('fDate').min = new Date(Date.now() - 14 * 86400e3).toLocaleDateString('sv-SE');

  $('btnRestore').onclick = () => { state.hidden.clear(); refresh(); };
  $('btnToExport').onclick = () => go('indir');
  $('btnToEditor').onclick = () => go('duzenle');
  $('btnEdit').onclick = () => go('duzenle');
  $('btnPng').onclick = () => task('Görsel hazırlanıyor', async () => { await exportPng(preview.current(), preview.index(), settings); status('PNG indirildi.'); });
  $('btnPdf').onclick = () => task('PDF hazırlanıyor', async () => { await exportPdf(state.packages, settings, progress); status('PDF indirildi.'); });
  $('btnImages').onclick = () => task('Görseller hazırlanıyor', async () => {
    await exportImages(state.packages, settings, progress);
    status('Görseller indirildi.');
    toast('Tarayıcı birden çok dosya indirmek için izin isterse "İzin ver" seçin.');
  });
  $('btnImgOpts').onclick = () => { const open = $('imgOpts').hidden; $('imgOpts').hidden = !open; $('btnImgOpts').setAttribute('aria-expanded', open); };
  $('btnZip').onclick = () => task('ZIP hazırlanıyor', async () => { await exportZip(state.packages, settings, progress); status('ZIP indirildi.'); });
  $('btnCopy').onclick = async () => {
    try { await navigator.clipboard.writeText($('caption').value); toast('Paylaşım metni kopyalandı.'); }
    catch { $('caption').select(); toast('Metin seçildi; Ctrl+C ile kopyalayın.'); }
  };
  $('btnSourcesTxt').onclick = () => download(new Blob([sourcesText(state.packages)], { type: 'text/plain;charset=utf-8' }), 'sources.txt');
  $('btnArchive').onclick = showArchive;
  $('btnLink').onclick = async () => {
    try {
      const { url } = await api.deviceLink();
      try { await navigator.clipboard.writeText(url); toast('Giriş bağlantısı kopyalandı. Telefonunuza gönderip bir kez açın.'); }
      catch { prompt('Giriş bağlantısı (kopyalayın):', url); }
    } catch (err) { toast(err.message, 'error'); }
  };
  $('btnShare').onclick = () => task('Sayfalar paylaşıma hazırlanıyor', share);
  $('btnFilters').onclick = () => { const open = $('filters').classList.toggle('open'); $('btnFilters').setAttribute('aria-expanded', open); };
  try { $('fWatch').value = localStorage.getItem('ehs.takip') || ''; } catch { /* saklama kapalı */ }
  $('fWatch').addEventListener('input', () => { try { localStorage.setItem('ehs.takip', $('fWatch').value); } catch { /* */ } list(); });

  $$('dialog [data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
  $$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
}

/* Uygulama olarak kurulum (PWA) */
window.addEventListener('appinstalled', () => toast('Studio uygulama olarak yüklendi.'));

async function init() {
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});
  $('today').textContent = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
  bind();
  design.bind();
  editor.bind();
  go('konu');
  await loadFonts();
  try {
    const { groups, concepts } = await api.getConcepts();
    state.groups = groups;
    concepts.forEach(c => state.concepts.set(c.id, c));
    renderConcepts();
    status('Bir konu seçin ya da günün bültenini tek tıkla hazırlayın.');
  } catch (err) { status(err.message); toast(err.message, 'error'); }
}

init();
