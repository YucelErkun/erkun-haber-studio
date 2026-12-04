/* PNG, PDF ve ZIP çıktıları */

import { toCanvas } from '../slides/compose.js';
import { CANVAS_H } from '../slides/draw.js';

const TR = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

export function slug(str, max = 60) {
  const s = String(str).toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, c => TR[c]).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (s.length <= max) return s || 'haber-paketi';
  const cut = s.slice(0, max + 1);
  return cut.slice(0, cut.lastIndexOf('-') > 20 ? cut.lastIndexOf('-') : max);
}

const NAMES = { rakam: 'rakam', alinti: 'alinti', kapak: 'kapak', icindekiler: 'kisaca', ozet: 'ozet', haber: 'haber', detay: 'detay', rakamlar: 'rakamlar', basliklar: 'basliklar', kaynakca: 'kaynakca', kapanis: 'kapanis' };
/* Görsel biçimi: png (varsayılan), jpg ya da webp */
const FORMATS = { png: { type: 'image/png', ext: 'png' }, jpg: { type: 'image/jpeg', ext: 'jpg' }, webp: { type: 'image/webp', ext: 'webp' } };
const imageType = settings => FORMATS[settings?.imageFormat] || FORMATS.png;
const imageBlob = (canvas, settings) => {
  const f = imageType(settings);
  return blobOf(canvas, f.type, f.type === 'image/png' ? undefined : (Number(settings.imageQuality) || 92) / 100);
};
export const fileName = (slide, i, settings) => `${String(i + 1).padStart(2, '0')}-${NAMES[slide.kind] || 'sayfa'}.${imageType(settings).ext}`;

const stamp = t => new Date(t).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' });

export function sourcesText(packages) {
  const out = ['Kaynakça', `Hazırlanma: ${stamp(Date.now())}`, ''];
  for (const p of packages) {
    if (packages.length > 1) out.push(`== ${p.title}`, '');
    p.stories.forEach((s, i) => {
      out.push(`${i + 1}. ${s.title}`, `   Yayın zamanı: ${stamp(s.published)}`);
      if (s.textFrom) out.push(`   Detay metni: ${s.textFrom} (${s.textUrl})`);
      for (const src of s.sources) out.push(`   - ${src.name}: ${src.title}`, `     ${src.url}`);
      if (s.photoCredit) out.push(`   Fotoğraf: ${s.photoCredit}${s.photoUrl ? ` (${s.photoUrl})` : ''}`);
      out.push('');
    });
  }
  return out.join('\r\n');
}

function metadata(p, files, settings) {
  return {
    paket: p.title, konsept: p.conceptName, olusturulma: new Date().toISOString(),
    boyut: `${1080 * settings.quality}x${CANVAS_H * settings.quality}`,
    ayarlar: { paketTuru: settings.mode, yogunluk: settings.density, tema: settings.surface, kapak: settings.cover },
    sayfalar: p.slides.map((s, i) => ({ sira: i + 1, dosya: files[i], tur: s.kind, baslik: s.title })),
    haberler: p.stories.map(s => ({
      baslik: s.title, kategori: s.category, yayinZamani: new Date(s.published).toISOString(),
      populerlikPuani: s.popularity, kaynakPuani: s.sourceScore, yayinSayisi: s.coverage,
      detayMetniKaynagi: s.textFrom || null,
      kaynaklar: s.sources.map(x => ({ ad: x.name, baslik: x.title, adres: x.url })),
    })),
  };
}

/* Paylaşım metni: başlıklar, kaynaklar ve etiketler (kural tabanlı) */
const hashtag = s => '#' + String(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map(w => w.charAt(0).toLocaleUpperCase('tr') + w.slice(1)).join('');
export function captionText(packages) {
  return packages.map(p => {
    const lines = [p.title, ''];
    if (p.stories.length === 1) {
      const s = p.stories[0];
      if (s.description) lines.push(s.description, '');
    } else p.stories.slice(0, 8).forEach(s => lines.push('▪ ' + s.title));
    if (p.stories.length > 1) lines.push('');
    const names = [...new Set(p.stories.flatMap(s => s.sources.map(x => x.name)))];
    lines.push('Kaynaklar: ' + names.slice(0, 6).join(', ') + (names.length > 6 ? ` ve ${names.length - 6} yayın daha` : ''));
    const credits = [...new Set(p.stories.map(s => s.photoCredit).filter(Boolean))];
    if (credits.length) lines.push('Fotoğraflar: ' + credits.join(', '));
    const tags = [...new Set([p.conceptName, ...p.stories.map(s => s.category)].map(hashtag))].slice(0, 5);
    lines.push('', tags.join(' '));
    return lines.join('\n');
  }).join('\n\n———\n\n');
}

const note = p => [
  p.title, '',
  `${p.slides.length} kare sayfa, ${p.stories.length} haber.`,
  'Sayfalar dosya adındaki sırayla paylaşılır. Kaynak listesi sources.txt dosyasındadır.',
  'Haber metinleri ilgili yayıncılara aittir; paylaşırken kaynak satırlarını koruyun.',
].join('\r\n');

const blobOf = (canvas, type, q) => new Promise((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error('Görsel oluşturulamadı'))), type, q));
const breathe = () => new Promise(r => setTimeout(r));

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function newPdf(title) {
  const pdf = new window.jspdf.jsPDF({ unit: 'pt', format: [1080, CANVAS_H], orientation: 'portrait', compress: true });
  pdf.setProperties({ title });
  return pdf;
}

function addPage(pdf, canvas, i) {
  if (i) pdf.addPage([1080, CANVAS_H], 'portrait');
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 1080, CANVAS_H, undefined, 'FAST');
}

export async function exportPng(pkg, i, settings) {
  download(await imageBlob(toCanvas(pkg.slides[i], settings.quality), settings), `${slug(pkg.title)}-${fileName(pkg.slides[i], i, settings)}`);
}

/* Tüm sayfaları ayrı görsel dosyaları olarak indirir */
export async function exportImages(packages, settings, progress) {
  const total = packages.reduce((n, p) => n + p.slides.length, 0);
  let done = 0;
  for (const [pi, p] of packages.entries()) {
    const prefix = packages.length > 1 ? `${pi + 1}-` : '';
    for (let i = 0; i < p.slides.length; i++) {
      download(await imageBlob(toCanvas(p.slides[i], settings.quality), settings), `${slug(p.title, 40)}-${prefix}${fileName(p.slides[i], i, settings)}`);
      progress(++done / total);
      // Tarayıcı art arda indirmeleri engellemesin diye kısa ara verilir.
      await new Promise(r => setTimeout(r, 350));
    }
  }
}

export async function exportPdf(packages, settings, progress) {
  const total = packages.reduce((n, p) => n + p.slides.length, 0);
  const title = packages.length > 1 ? `${packages[0].conceptName} paketleri` : packages[0].title;
  const pdf = newPdf(title);
  let done = 0;
  for (const p of packages) for (const slide of p.slides) {
    addPage(pdf, toCanvas(slide, settings.quality), done);
    progress(++done / total, `Sayfa ${done} / ${total}`);
    await breathe();
  }
  download(pdf.output('blob'), `${slug(title)}.pdf`);
}

export async function buildZip(packages, settings, progress = () => {}) {
  const zip = new window.JSZip();
  const many = packages.length > 1;
  const rootName = many ? `${slug(packages[0].conceptName)}-paketleri-${new Date().toISOString().slice(0, 10)}` : slug(packages[0].title);
  const root = zip.folder(rootName);
  const total = packages.reduce((n, p) => n + p.slides.length, 0);
  const used = new Set();
  let done = 0;

  for (const p of packages) {
    let name = slug(p.title);
    while (used.has(name)) name += '-2';
    used.add(name);
    const dir = many ? root.folder(name) : root;
    const pdf = newPdf(p.title);
    const files = [];
    for (let i = 0; i < p.slides.length; i++) {
      const canvas = toCanvas(p.slides[i], settings.quality);
      files.push(fileName(p.slides[i], i, settings));
      dir.file(files[i], await imageBlob(canvas, settings));
      addPage(pdf, canvas, i);
      progress((++done / total) * 0.85, `Sayfa ${done} / ${total}`);
      await breathe();
    }
    dir.file(`${name}.pdf`, pdf.output('arraybuffer'));
    dir.file('sources.txt', sourcesText([p]));
    dir.file('metadata.json', JSON.stringify(metadata(p, files, settings), null, 2));
    dir.file('not.txt', note(p));
    dir.file('paylasim-metni.txt', captionText([p]).replace(/\n/g, '\r\n'));
  }
  if (many) root.file('sources.txt', sourcesText(packages));

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 4 } },
    m => progress(0.85 + m.percent * 0.0015, 'Arşiv sıkıştırılıyor'));
  return { blob, name: `${rootName}.zip` };
}

export async function exportZip(packages, settings, progress) {
  const { blob, name } = await buildZip(packages, settings, progress);
  download(blob, name);
}
