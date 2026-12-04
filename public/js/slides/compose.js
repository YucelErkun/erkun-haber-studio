/* Seçilen haberler → paket(ler) → kare slaytlar. Slaytlarda uygulamanın adı geçmez. */

import { themeFor } from './themes.js';
import { select, words, pickNumber, pickQuote } from './content.js';
import * as page from './pages.js';
import { cover, autoNumber } from './covers.js';
import { watermark } from './watermark.js';
import { frame, SIZE, CANVAS_H, PAD, setFormat } from './draw.js';

const longDate = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
const shortDate = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const hour = t => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

export const EDITIONS = { sabah: 'Sabah Bülteni', aksam: 'Akşam Bülteni', gunluk: 'Günlük Özet' };

function storySlides(t, story, ctx) {
  const { mode, density, conceptId, single, photo, layout } = ctx;
  const pick = select(story, mode, conceptId);
  // Kullanıcının yazdığı açılış metni, seçilen ilk cümlelerin yerine geçer.
  if (story.customLead?.trim()) pick.lead = [story.customLead.trim()];
  const out = [];
  const restWords = words(pick.rest.join(' '));
  const short = !pick.rest.length || restWords < 30;
  const lead = short && mode !== 'kisa' ? [...pick.lead, ...pick.rest] : pick.lead;
  const tag = mode === 'kisa' || (short && !single) ? 'Kısa haber' : single ? 'Özet' : story.category;
  const rest = short ? [] : pick.rest;
  let first = page.summary(t, story, lead, { kind: single ? 'ozet' : 'haber', tag, photo, layout });
  // Fotoğraflı sayfaya sığmayan cümleler detaya geçer; çok azsa yazılı düzen kullanılır.
  if (first.overflow?.length && words([...first.overflow, ...rest].join(' ')) < 30) first = page.summary(t, story, lead, { kind: single ? 'ozet' : 'haber', tag });
  out.push(first);
  const extras = mode === 'detayli' && ctx.extras;
  const num = extras ? pickNumber(story) : null;
  if (num) out.push(page.numberCard(t, story, num));
  const more = [...(first.overflow || []), ...rest];
  if (more.length) out.push(...page.details(t, story, more, density));
  const quote = extras ? pickQuote(story) : null;
  if (quote) out.push(page.quoteCard(t, story, quote));
  if (pick.figures.length && !num) out.push(page.figures(t, story, pick.figures));
  return out.map(s => ({ ...s, sources: story.sources, storyId: story.id }));
}

/* Kapakta kullanılacak metin ve görseller */
export function coverData(t, stories, info) {
  const { concept, settings, edition, images = {}, coverText = {} } = info;
  const single = stories.length === 1;
  const bulletin = concept.group === 'bulten';
  const conceptName = concept.id === 'genel' && edition ? EDITIONS[edition] : concept.label;
  const newsDate = info.newsDate || info.createdAt;
  const date = longDate(newsDate);
  const sourceCount = new Set(stories.flatMap(s => s.sources.map(x => x.name))).size;
  const title = single ? stories[0].title : bulletin ? `${conceptName}: ${new Date(newsDate).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }).replace(' ', ' ')}` : `${concept.label} gündemi`;
  const subtitle = single ? `${date}. ${stories[0].coverage} kaynaktan derlendi.` : `${date}. ${stories.length} haber, ${sourceCount} yayın.`;
  const shownTitle = coverText.title?.trim() || title;
  const number = autoNumber(shownTitle, stories.length, stories[0].coverage);
  if (coverText.number?.trim()) Object.assign(number, { value: coverText.number.trim(), caption: coverText.numberCaption?.trim() || number.caption });

  const look = { dim: settings.photoDim, fx: settings.photoX, fy: settings.photoY, zoom: settings.photoZoom, bright: settings.photoBright, gray: settings.photoGray, target: 'cover' };
  const newsPhotos = stories.map(s => images.stories?.get(s.id)).filter(Boolean);
  let photo = null;
  if (images.photo) photo = { img: images.photo, credit: images.photoCredit || '', ...look };
  else if (settings.coverPhoto && newsPhotos.length) photo = { ...newsPhotos[0], ...look };

  return {
    conceptName, date, packageTitle: shownTitle, ownPhoto: !!images.photo,
    data: {
      title: shownTitle, subtitle: coverText.subtitle?.trim() || subtitle,
      concept: coverText.tag?.trim() || (single && stories[0].breaking ? 'Son dakika' : conceptName),
      line: t.line || '', date, brand: settings.brand.trim(), number,
      city: concept.group === 'sehir' ? concept.label : null,
      entries: single ? [] : stories.map(s => s.title),
      times: stories.map(s => hour(s.published)),
      lead: single ? stories[0].description : '',
      scale: Number(settings.coverScale) / 100, align: settings.coverAlign, upper: settings.coverUpper,
      photo, photos: settings.coverPhoto ? newsPhotos : [],
    },
  };
}

export const makeCover = (t, data, settings, variant = settings.cover) =>
  cover(t, data, variant, { bg: settings.coverBg, ink: settings.coverInk, accent: settings.coverAccent, font: settings.coverFont });

/* Bir slayta çerçeve, içerik ve filigranı çizen işlevi bağlar */
/* Bir slayta çerçeve, içerik ve filigranı çizen işlevi bağlar.
   edits: kullanıcının sayfa bazında verdiği başlık konumu, boyutu ve rengi (anahtar: slide.key). */
export function wire(slide, t, meta, settings, logo, edits = {}) {
  slide.render = (ctx, scale = 1) => {
    const theme = slide.theme || t;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, SIZE, CANVAS_H);
    ctx.translate(0, PAD);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    slide.regions = [];
    ctx.__regions = slide.regions;
    ctx.__edit = edits[slide.key] || {};
    ctx.__hl = settings.highlight ? theme.accent : null;
    frame(ctx, theme, { ...meta, bare: slide.bare, backdrop: slide.backdrop });
    ctx.textBaseline = 'top';
    ctx.save();
    slide.paint(ctx);
    ctx.restore();
    ctx.__regions = null;
    ctx.__edit = null;
    ctx.__hl = null;
    watermark(ctx, settings, logo, theme, slide.kind === 'kapak');
    ctx.restore();
  };
  return slide;
}

export const metaFor = (settings, concept, newsDate, index, total) => ({
  index, total, concept, date: longDate(newsDate), shortDate: shortDate(newsDate),
  signature: settings.signature.trim(), brand: settings.brand.trim(),
  progress: settings.progressBar, pageNo: settings.pageNo,
});

function build(stories, info) {
  const { concept, settings, images = {}, hidden = new Set(), order = [], slideEdits = {} } = info;
  const t = themeFor(concept.id, settings);
  const single = stories.length === 1;
  const { conceptName, date, data, packageTitle, ownPhoto } = coverData(t, stories, info);
  const newsDate = info.newsDate || info.createdAt;

  const first = makeCover(t, data, settings);
  // Tek haberde kapak aynı fotoğrafı kullanıyorsa haber sayfasında tekrarlanmaz.
  const skipPhoto = single && first.usedPhoto && !ownPhoto;
  let slides = [first];
  if (stories.length >= 3) slides.push(...page.contents(t, stories));
  for (const story of stories) {
    const photo = settings.photoLayout !== 'yok' && !skipPhoto ? images.stories?.get(story.id) : null;
    slides.push(...storySlides(t, story, { mode: settings.mode, density: settings.density, conceptId: concept.id, single, photo, layout: settings.photoLayout, extras: settings.extras }));
  }
  slides.push(...page.bibliography(t, stories));
  if (settings.closingOn) slides.push(page.closing(t, { title: settings.closingTitle.trim(), message: settings.closing.trim(), concept: conceptName, date }));

  // Her sayfanın kalıcı anahtarı: kullanıcının çıkardığı sayfalar yeniden üretimde de çıkarılmış kalır.
  const count = {};
  for (const s of slides) { const k = `${s.kind}:${s.storyId || ''}`; count[k] = (count[k] || 0) + 1; s.key = `${k}:${count[k]}`; }
  for (const s of slides) s.target = s.kind === 'kapak' ? 'cover' : s.storyId ? `story:${s.storyId}` : null;
  const removed = slides.filter((s, i) => i && hidden.has(s.key)).length;
  slides = slides.filter((s, i) => !i || !hidden.has(s.key));
  // Kullanıcının sürükleyerek verdiği sıra; kapak her zaman başta kalır.
  if (order.length) {
    const pos = new Map(order.map((k, i) => [k, i]));
    const rest = slides.slice(1).map((s, i) => ({ s, k: pos.has(s.key) ? pos.get(s.key) : order.length + i }));
    slides = [slides[0], ...rest.sort((a, b) => a.k - b.k).map(x => x.s)];
  }

  // Kaynakça sayfaları varsayılan olarak numaraya ve ilerleme çizgisine katılmaz (ör. 7/7).
  const counted = s => settings.countBiblio || s.kind !== 'kaynakca';
  const total = slides.filter(counted).length;
  let n = 0;
  slides.forEach(slide => {
    const meta = metaFor(settings, conceptName, newsDate, counted(slide) ? n++ : n - 1, total);
    meta.uncounted = !counted(slide);
    meta.swipe = settings.swipeHint && slide.kind === 'kapak' && slides.length > 1;
    meta.sourceLine = settings.sourceLine && slide.sources ? page.sourceLine(slide.sources) : '';
    wire(slide, t, meta, settings, images.logo, slideEdits);
  });
  return { title: packageTitle, conceptName, concept: concept.id, stories, slides, removed, theme: t };
}

export function compose(stories, info) {
  setFormat(info.settings.format);
  // Ayrı paketlerde kapak metni her pakete kendi haberinden gelir.
  if (info.settings.grouping === 'ayri' && stories.length > 1) return stories.map(s => build([s], { ...info, coverText: {} }));
  return [build(stories, info)];
}

export function toCanvas(slide, scale = 1, canvas = document.createElement('canvas')) {
  canvas.width = Math.round(SIZE * scale);
  canvas.height = Math.round(CANVAS_H * scale);
  slide.render(canvas.getContext('2d'), scale);
  return canvas;
}

let fontsReady;
export function loadFonts() {
  const faces = [...[400, 500, 600, 700, 800, 900].map(w => `${w} 40px "EHS Sans"`), ...[400, 600, 700].map(w => `${w} 40px "EHS Serif"`)];
  return (fontsReady ||= Promise.all(faces.map(f => document.fonts.load(f, 'Aağüşıöçİ'))).catch(() => {}));
}
