'use strict';
/* Testler için uydurma yayınlar ve haberler. Üründe kullanılmaz. */
const http = require('http');

const metro = {
  a: ['Ankara\'da yeni metro hattının ihalesi tamamlandı', 'Başkentin doğu ve batı aksını bağlayacak raylı sistem hattında ikinci etap ihalesi sonuçlandı. Çalışmaların önümüzdeki ay başlaması planlanıyor.'],
  b: ['Ankara yeni metro hattı ihalesi sonuçlandı', 'Raylı sistem projesinin ikinci etabında yüklenici firma belirlendi, metro çalışmaları gelecek ay başlayacak.'],
  c: ['SON DAKİKA | Başkent Ankara\'da metro ihalesi tamamlandı: Yeni hat 11 istasyonlu', 'Yeni metro hattı tamamlandığında günde yaklaşık 400 bin yolcu taşıyacak.'],
};
const other = [
  ['Merkez Bankası faiz kararını açıkladı', 'Merkez Bankası politika faizini sabit tuttuğunu duyurdu. Karar metninde enflasyon görünümüne dikkat çekildi.'],
  ['İzmir Körfezi\'nde temizlik çalışmaları hızlandı', 'Körfezin iç kesiminde dip taraması ve arıtma kapasitesi artırımı için ekipler sahada.'],
  ['Üniversitelerde yeni burs programı başlıyor', 'Yükseköğretim öğrencilerine yönelik yeni burs programının başvuruları gelecek hafta açılacak.'],
  ['Günlük burç yorumları açıklandı', 'Burçlar.'],
  ['Milli basketbolcular Avrupa kupasında galip', 'Temsilcimiz deplasmanda oynadığı karşılaşmayı 82-76 kazandı.'],
];

const paragraphs = [
  'Ankara Büyükşehir yetkilileri, başkentin doğu ve batı aksını birbirine bağlayacak yeni metro hattında ikinci etap ihalesinin tamamlandığını açıkladı. Çalışmaların önümüzdeki ay başlaması planlanıyor.',
  'Proje kapsamında toplam 11 istasyon inşa edilecek ve mevcut raylı sistem hatlarıyla üç ayrı noktada aktarma sağlanacak. Hattın uzunluğu 18 kilometre olarak hesaplanıyor.',
  'Hattın tamamlanmasıyla birlikte günde yaklaşık 400 bin yolcunun taşınması hedefleniyor. Yetkililere göre merkez ile batı ilçeleri arasındaki yolculuk süresi 55 dakikadan 28 dakikaya inecek.',
  'İhaleyi kazanan konsorsiyum, saha hazırlıklarının ardından ilk olarak istasyon kazılarına başlayacak. Şantiye kurulumunun yaklaşık altı hafta süreceği belirtildi.',
  'Yetkililer, çalışmalar sırasında trafiğin olumsuz etkilenmemesi için alternatif güzergâhların belirlendiğini bildirdi. Yol kapatmaları en az on gün önceden duyurulacak.',
  'Ulaşım planlamacıları, hattın yalnızca yolculuk süresini kısaltmayacağını, aynı zamanda ana arterlerdeki araç yoğunluğunu yüzde 12 oranında azaltabileceğini ifade ediyor.',
  'Projenin finansmanının bir bölümü uzun vadeli dış kredi ile karşılanacak. Toplam yatırım tutarının 9 milyar lirayı aşması bekleniyor.',
  'Büyükşehir Belediye Başkanı, "Bu hat başkentin doğusu ile batısını yarım saatte birbirine bağlayacak" dedi.',
  'Mahalle sakinleri ise istasyon çıkışlarının otobüs duraklarıyla birlikte planlanmasını ve erişilebilirlik düzenlemelerinin baştan yapılmasını talep ediyor.',
  'Hattın ilk bölümünün iki yıl içinde hizmete girmesi, tamamının ise 2030 yılında açılması öngörülüyor. İlerleme raporları her üç ayda bir kamuoyuyla paylaşılacak.',
];

const x = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const rss = (items, img) => `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>t</title>${items.map(([t, d, link, h], i) =>
  `<item><title><![CDATA[${t}]]></title><link>${x(link)}</link>${img && !i ? `<enclosure url="${x(img)}" type="image/png" length="1"/>` : ''}<description><![CDATA[<img src="x"/> ${d}]]></description><pubDate>${new Date(Date.now() - h * 3600e3).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`;

/* Küçük, düz renkli PNG (testte gerçek fotoğraf yerine) */
const zlib = require('zlib');
function photo(name) {
  const w = 960, h = 640;
  const seed = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = y * (w * 3 + 1) + 1 + x * 3;
    const sun = (x - 640) ** 2 + (y - 220) ** 2 < 140 ** 2;
    const hill = y > 640 - Math.abs(x - 330) * -0.9 - 300 + Math.abs(x - 330) * 1.6;
    raw[o] = sun ? 240 : hill ? 30 : (seed * 7 + y / 4) % 120;
    raw[o + 1] = sun ? 200 : hill ? 70 : 80 + y / 8;
    raw[o + 2] = sun ? 110 : hill ? 60 : 150 + (seed % 60);
  }
  const chunk = (type, data) => { const b = Buffer.alloc(8 + data.length + 4); b.writeUInt32BE(data.length, 0); b.write(type, 4); data.copy(b, 8); b.writeUInt32BE(zlib.crc32 ? zlib.crc32(Buffer.concat([Buffer.from(type), data])) : crc(Buffer.concat([Buffer.from(type), data])), 8 + data.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function crc(buf) {
  let c = ~0;
  for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); }
  return (~c) >>> 0;
}

function start(port = 0) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const base = `http://127.0.0.1:${server.address().port}`;
      const [, kind, id] = req.url.split('/');
      if (kind === 'feed') {
        const items = [[...metro[id], `${base}/haber/metro-${id}`, 2]];
        other.forEach(([t, d], i) => { if (id === 'a' || (id === 'b' && i < 2)) items.push([t, d, `${base}/haber/${id}-${i}`, 3 + i]); });
        res.writeHead(200, { 'content-type': 'application/rss+xml' });
        return res.end(rss(items, id !== 'c' ? `${base}/foto/${id}.png` : ''));
      }
      if (kind === 'foto') {
        res.writeHead(200, { 'content-type': 'image/png' });
        return res.end(photo(id));
      }
      if (kind === 'haber') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        const body = id.startsWith('metro') ? paragraphs : [other[+id.split('-')[1]]?.[1] || ''];
        return res.end(`<html><head><meta property="og:image" content="${base}/foto/og-${id}.png"></head><body><nav><p>Menü menü menü menü menü menü menü menü menü menü menü.</p></nav><article><img src="${base}/foto/ic-${id}.png" width="900"><img src="${base}/logo.svg">${body.map(p => `<p>${p}</p>`).join('')}<p>Haberin devamı için tıklayın ve abone olun, bildirimleri açın.</p></article></body></html>`);
      }
      res.writeHead(404); res.end();
    });
    server.listen(port, '127.0.0.1', () => {
      const base = `http://127.0.0.1:${server.address().port}`;
      const sources = [['a', 'Deneme Ajansı', 95, ['gundem', 'manset']], ['b', 'Örnek Gazete', 85, ['gundem']], ['c', 'Test Haber', 70, ['gundem', 'city:ankara']]]
        .map(([id, name, w, tags]) => ({ name, w, url: `${base}/feed/${id}`, tags, lang: 'tr' }));
      sources.push({ name: 'Kapalı Yayın', w: 50, url: `${base}/yok`, tags: ['gundem'], lang: 'tr' });
      resolve({ server, base, sources });
    });
  });
}
module.exports = { start, paragraphs };
