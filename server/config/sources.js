'use strict';

/*
 * Kaynak havuzu.
 *  w     : kaynak puanı (0-100) — yayıncının büyüklüğü ve görünürlüğü
 *  tags  : akışın konusu; konseptler bu etiketlere göre akış seçer
 * Yeni kaynak eklemek için tek satır yeterlidir.
 */

const S = [];
const add = (name, w, feeds, lang = 'tr') => {
  for (const [url, ...tags] of feeds) S.push({ name, w, url, tags, lang });
};

add('Anadolu Ajansı', 96, [
  ['https://www.aa.com.tr/tr/rss/default?cat=guncel', 'gundem', 'sondakika'],
  ['https://www.aa.com.tr/tr/rss/default?cat=ekonomi', 'ekonomi'],
  ['https://www.aa.com.tr/tr/rss/default?cat=dunya', 'dunya'],
  ['https://www.aa.com.tr/tr/rss/default?cat=spor', 'spor'],
  ['https://www.aa.com.tr/tr/rss/default?cat=bilim-teknoloji', 'teknoloji'],
  ['https://www.aa.com.tr/tr/rss/default?cat=kultur', 'kultur'],
  ['https://www.aa.com.tr/tr/rss/default?cat=analiz', 'analiz'],
]);
add('TRT Haber', 94, [
  ['https://www.trthaber.com/manset_articles.rss', 'gundem', 'manset'],
  ['https://www.trthaber.com/sondakika_articles.rss', 'gundem', 'sondakika'],
  ['https://www.trthaber.com/ekonomi_articles.rss', 'ekonomi'],
  ['https://www.trthaber.com/dunya_articles.rss', 'dunya'],
  ['https://www.trthaber.com/spor_articles.rss', 'spor'],
  ['https://www.trthaber.com/bilim_teknoloji_articles.rss', 'teknoloji'],
  ['https://www.trthaber.com/kultur_sanat_articles.rss', 'kultur'],
  ['https://www.trthaber.com/egitim_articles.rss', 'egitim'],
  ['https://www.trthaber.com/ozel_haber_articles.rss', 'dosya'],
  ['https://www.trthaber.com/dosya_haber_articles.rss', 'dosya'],
]);
add('NTV', 92, [
  ['https://www.ntv.com.tr/gundem.rss', 'gundem'],
  ['https://www.ntv.com.tr/turkiye.rss', 'gundem'],
  ['https://www.ntv.com.tr/dunya.rss', 'dunya'],
  ['https://www.ntv.com.tr/ekonomi.rss', 'ekonomi'],
  ['https://www.ntv.com.tr/teknoloji.rss', 'teknoloji'],
  ['https://www.ntv.com.tr/otomobil.rss', 'otomotiv'],
  ['https://www.ntv.com.tr/egitim.rss', 'egitim'],
]);
add('Hürriyet', 90, [
  ['https://www.hurriyet.com.tr/rss/anasayfa', 'gundem', 'manset'],
  ['https://www.hurriyet.com.tr/rss/gundem', 'gundem'],
  ['https://www.hurriyet.com.tr/rss/ekonomi', 'ekonomi'],
  ['https://www.hurriyet.com.tr/rss/dunya', 'dunya'],
  ['https://www.hurriyet.com.tr/rss/spor', 'spor'],
  ['https://www.hurriyet.com.tr/rss/teknoloji', 'teknoloji'],
  ['https://www.hurriyet.com.tr/rss/egitim', 'egitim'],
]);
add('Sabah', 86, [
  ['https://www.sabah.com.tr/rss/gundem.xml', 'gundem'],
  ['https://www.sabah.com.tr/rss/ekonomi.xml', 'ekonomi'],
  ['https://www.sabah.com.tr/rss/spor.xml', 'spor'],
  ['https://www.sabah.com.tr/rss/kultur-sanat.xml', 'kultur'],
  ['https://www.sabah.com.tr/rss/egitim.xml', 'egitim'],
  ['https://www.sabah.com.tr/rss/ankara.xml', 'city:ankara'],
  ['https://www.sabah.com.tr/rss/istanbul.xml', 'city:istanbul'],
  ['https://www.sabah.com.tr/rss/izmir.xml', 'city:izmir'],
  ['https://www.sabah.com.tr/rss/antalya.xml', 'city:antalya'],
]);
add('Milliyet', 86, [
  ['https://www.milliyet.com.tr/rss/rssnew/sondakikarss.xml', 'gundem', 'sondakika'],
  ['https://www.milliyet.com.tr/rss/rssnew/ekonomirss.xml', 'ekonomi'],
  ['https://www.milliyet.com.tr/rss/rssnew/dunyarss.xml', 'dunya'],
  ['https://www.milliyet.com.tr/rss/rssnew/teknolojirss.xml', 'teknoloji'],
]);
add('Habertürk', 86, [
  ['https://www.haberturk.com/rss', 'gundem', 'manset'],
  ['https://www.haberturk.com/rss/ekonomi.xml', 'ekonomi'],
  ['https://www.haberturk.com/rss/spor.xml', 'spor'],
  ['https://www.haberturk.com/rss/teknoloji.xml', 'teknoloji'],
]);
add('CNN Türk', 86, [
  ['https://www.cnnturk.com/feed/rss/all/news', 'gundem', 'sondakika'],
  ['https://www.cnnturk.com/feed/rss/ekonomi/news', 'ekonomi'],
  ['https://www.cnnturk.com/feed/rss/spor/news', 'spor'],
  ['https://www.cnnturk.com/feed/rss/teknoloji/news', 'teknoloji'],
]);
add('Sözcü', 82, [
  ['https://www.sozcu.com.tr/rss/gundem.xml', 'gundem'],
  ['https://www.sozcu.com.tr/rss/ekonomi.xml', 'ekonomi'],
  ['https://www.sozcu.com.tr/rss/spor.xml', 'spor'],
  ['https://www.sozcu.com.tr/rss/otomobil.xml', 'otomotiv'],
]);
add('Cumhuriyet', 80, [
  ['https://www.cumhuriyet.com.tr/rss', 'gundem'],
  ['https://www.cumhuriyet.com.tr/rss/bilim-teknoloji', 'teknoloji', 'bilim'],
]);
add('BBC Türkçe', 90, [['https://feeds.bbci.co.uk/turkce/rss.xml', 'dunya', 'gundem']]);
add('Yeni Şafak', 72, [['https://www.yenisafak.com/rss?xml=gundem', 'gundem']]);
add('Ensonhaber', 68, [['https://www.ensonhaber.com/rss/ensonhaber.xml', 'gundem']]);
add('Mynet', 62, [['https://www.mynet.com/haber/rss/sondakika', 'gundem', 'sondakika']]);

/* Finans */
add('Bloomberg HT', 84, [['https://www.bloomberght.com/rss', 'finans', 'ekonomi']]);
add('Dünya Gazetesi', 78, [['https://www.dunya.com/rss?dunya', 'finans', 'ekonomi']]);
add('CNBC-e', 74, [['https://www.cnbce.com/rss', 'finans']]);
add('Forbes Türkiye', 66, [['https://www.forbes.com.tr/rss', 'finans']]);
add('Webrazzi', 72, [['https://webrazzi.com/feed', 'teknoloji', 'girisim']]);

/* Teknoloji, bilim, uzay, savunma */
add('ShiftDelete', 70, [['https://shiftdelete.net/feed', 'teknoloji']]);
add('DonanımHaber', 70, [['https://www.donanimhaber.com/rss/tum/', 'teknoloji']]);
add('Webtekno', 68, [['https://www.webtekno.com/rss.xml', 'teknoloji']]);
add('Log', 56, [['https://www.log.com.tr/feed/', 'teknoloji']]);
add('Evrim Ağacı', 64, [['https://evrimagaci.org/rss.xml', 'bilim']]);
add('Kozmik Anafor', 52, [['https://www.kozmikanafor.com/feed/', 'uzay', 'bilim']]);
add('DefenceTurk', 62, [['https://www.defenceturk.net/feed', 'savunma']]);
add('SavunmaSanayiST', 60, [['https://www.savunmasanayist.com/feed/', 'savunma']]);
add('C4 Defence', 58, [['https://www.c4defence.com/tr/feed/', 'savunma']]);

/* Spor */
add('NTV Spor', 84, [['https://www.ntvspor.net/rss/anasayfa', 'spor']]);
add('A Spor', 74, [['https://www.aspor.com.tr/rss/anasayfa.xml', 'spor']]);
add('Fotomaç', 70, [['https://www.fotomac.com.tr/rss/anasayfa.xml', 'spor']]);
add('Ajansspor', 62, [['https://ajansspor.com/rss', 'spor']]);

/* Kültür-sanat */
add('Edebiyat Haber', 56, [['https://www.edebiyathaber.net/feed/', 'kultur']]);
add('Argonotlar', 52, [['https://argonotlar.com/feed/', 'kultur']]);
add('Gazete Sanat', 50, [['https://www.gazetesanat.com/feed', 'kultur']]);
add('Arkeofili', 56, [['https://arkeofili.com/feed/', 'kultur', 'bilim']]);

/* Çevre / iklim */
add('Yeşil Gazete', 62, [['https://yesilgazete.org/feed/', 'cevre']]);
add('İklim Haber', 62, [['https://www.iklimhaber.org/feed/', 'cevre']]);

/* Şehir ve yerel akışlar */
add('HaberX', 44, [
  ['https://www.haberx.com/yerel/ankara-haberleri/feed/', 'city:ankara'],
  ['https://www.haberx.com/yerel/izmir-haberleri/feed/', 'city:izmir'],
  ['https://www.haberx.com/yerel/antalya-haberleri-yerel/feed/', 'city:antalya'],
]);
add('Gazetem İzmir', 48, [['https://www.gazetemizmir.com/rss/category/izmir', 'city:izmir']]);

/* Uluslararası (isteğe bağlı, haberler özgün dilinde gelir) */
add('BBC News', 92, [
  ['https://feeds.bbci.co.uk/news/technology/rss.xml', 'teknoloji'],
  ['https://feeds.bbci.co.uk/sport/rss.xml', 'spor'],
], 'en');
add('The Verge', 74, [['https://www.theverge.com/rss/index.xml', 'teknoloji']], 'en');
add('Ars Technica', 74, [['https://feeds.arstechnica.com/arstechnica/index', 'teknoloji', 'bilim']], 'en');

/* Testlerde ya da kendi listenizi kullanmak için: EHS_SOURCES=/yol/liste.json */
module.exports = process.env.EHS_SOURCES
  ? JSON.parse(require('fs').readFileSync(process.env.EHS_SOURCES, 'utf8'))
  : S;
