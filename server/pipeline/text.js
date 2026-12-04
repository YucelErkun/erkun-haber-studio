'use strict';

const STOP = new Set(('ve ile için bir bu şu o da de ki mi mı mu mü en çok daha sonra önce göre gibi kadar olan olarak oldu olacak etti edildi dedi diye ' +
  'son dakika haber haberi haberleri açıklama açıkladı açıklandı yeni ilk tüm her ne nasıl neden hangi kaç var yok ise ancak ama veya ya yıl gün bugün dün yarın ' +
  'işte belli büyük the a an of to in on for and is are with at as by from').split(' '));

const lower = s => String(s || '').toLocaleLowerCase('tr');
const plain = s => lower(s).replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u');

/* Türkçe için hafif kök bulma: kesme sonrası ek atılır, sözcük ilk 5 harfe indirilir. */
function tokens(text) {
  return plain(text)
    .replace(/[’'`´]\p{L}+/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(w => w.length > 1 && !STOP.has(w))
    .map(w => (/^\d+$/.test(w) ? w : w.slice(0, 5)));
}

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function matcher(terms) {
  if (!terms.length) return null;
  const parts = terms.map(t => t.endsWith('$') ? escapeRe(plain(t.slice(0, -1))) + '(?![\\p{L}\\p{N}])' : escapeRe(plain(t)));
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${parts.join('|')})`, 'gu');
  return text => (plain(text).match(re) || []).length;
}

/* Arama motoru yemi içerikler bültene alınmaz. */
const JUNK = /(burç yorum|günlük burç|namaz vakit|iftar saat|sahur vakti|hava durumu \d|loto sonu[çc]|[şs]ans topu|on numara sonu|aktüel (ürün|katalog)|aktüel$|(a101|bim|şok) .*(katalog|indirim)|hangi kanalda|canlı izle|şifresiz|ne zaman açıklanacak\?|rüya tabiri|kimdir\?|kaç yaşında|son bölüm izle|yayın akışı|nöbetçi eczane|elektrik kesintisi sorgula|döviz kuru \d|fotoğraf galerisi)/i;

const isJunk = title => JUNK.test(lower(title));

function cleanTitle(title, source) {
  let t = String(title || '').replace(/\s+/g, ' ').trim();
  t = t.replace(/^(son\s+dak[iıİ]ka[^:|!\-–]{0,30}[:|!\-–]+\s*|fla[şŞ]\s*[:!|]+\s*)/i, '');
  t = t.replace(new RegExp(`\\s+[-|–]\\s+${escapeRe(source)}.*$`, 'i'), '');
  t = t.replace(/\s*[|]\s*[^|]{2,30}(haber(leri)?|gazetesi)$/i, '');
  t = t.replace(/\s*\.{3}$/, '').replace(/\s+(video|foto|galeri)\s+haber$/i, '');
  const letters = t.replace(/[^\p{L}]/gu, '');
  if (letters.length > 12 && letters === letters.toLocaleUpperCase('tr')) {
    t = lower(t).replace(/(^|[\s"“(])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('tr'));
  }
  return t.charAt(0).toLocaleUpperCase('tr') + t.slice(1);
}

module.exports = { tokens, matcher, isJunk, cleanTitle, lower, plain };
