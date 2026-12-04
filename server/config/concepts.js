'use strict';

/*
 * Konseptler. Her konsept iki tür akış kullanır:
 *  trusted  : bu etiketli akışlardaki her haber konsepte aittir
 *  filtered : bu etiketli akışlardan yalnızca anahtar sözcük eşleşenler alınır
 * keywords: sözcük başından eşleşir ("üniversite" → "üniversitelerde").
 *           Sonuna "$" konan terim tam sözcük olarak aranır.
 */

const GENERAL = ['gundem', 'dunya'];
const ALL_TR = ['gundem', 'manset', 'sondakika', 'dunya', 'ekonomi', 'finans', 'spor', 'teknoloji', 'kultur', 'cevre', 'egitim', 'dosya', 'analiz', 'savunma', 'bilim', 'uzay', 'otomotiv', 'girisim'];

const city = (id, label, keywords) => ({
  id, label, group: 'sehir',
  trusted: ['city:' + id],
  filtered: [...GENERAL, 'ekonomi', 'kultur', 'spor'],
  keywords,
});

const CONCEPTS = [
  { id: 'genel', label: 'Genel Bülten', group: 'bulten', trusted: ALL_TR, filtered: [], keywords: [] },
  { id: 'turkiye', label: 'Türkiye Geneli', group: 'bulten', trusted: ['gundem', 'manset', 'sondakika', 'ekonomi', 'egitim'], filtered: [], keywords: [], excludeCategory: /d[üu]nya|world/i },
  { id: 'populer', label: 'Popüler Kaynaklar', group: 'bulten', trusted: ALL_TR, filtered: [], keywords: [], minWeight: 80 },

  city('ankara', 'Ankara', ['ankara', 'başkentte', 'başkentin', 'çankaya', 'keçiören', 'yenimahalle', 'mamak', 'etimesgut', 'sincan', 'altındağ', 'pursaklar', 'gölbaşı', 'polatlı', 'kızılay']),
  city('istanbul', 'İstanbul', ['istanbul', 'kadıköy', 'beşiktaş belediye', 'üsküdar', 'beyoğlu', 'bakırköy', 'esenyurt', 'küçükçekmece', 'pendik', 'kartal belediye', 'sarıyer', 'şişli', 'marmaray', 'boğaziçi köprü']),
  city('izmir', 'İzmir', ['izmir', 'karşıyaka', 'bornova', 'konak belediye', 'buca', 'çiğli', 'bayraklı', 'karabağlar', 'gaziemir', 'urla', 'çeşme$', 'bergama', 'ödemiş', 'torbalı', 'aliağa']),
  city('antalya', 'Antalya', ['antalya', 'alanya', 'manavgat', 'kepez', 'muratpaşa', 'konyaaltı', 'kemer$', 'serik', 'döşemealtı', 'kumluca', 'kaleiçi']),

  { id: 'teknoloji', label: 'Teknoloji', group: 'kuresel',
    trusted: ['teknoloji', 'bilim', 'uzay', 'savunma', 'otomotiv'], filtered: [...GENERAL, 'ekonomi'],
    keywords: ['teknoloji', 'yapay zeka', 'yapay zekâ', 'yazılım', 'siber', 'uydu', 'uzay', 'roket', 'nasa$', 'savunma sanayi', 'insansız', 'siha$', 'iha$', 'otomobil', 'elektrikli araç', 'robot', 'çip$', 'kuantum', 'bilim insan', 'akıllı telefon', 'togg', 'aselsan', 'baykar', 'tusaş', 'roketsan'] },
  { id: 'spor', label: 'Spor', group: 'kuresel',
    trusted: ['spor'], filtered: GENERAL,
    keywords: ['futbol', 'basketbol', 'voleybol', 'şampiyonlar ligi', 'süper lig', 'olimpiyat', 'atletizm', 'milli takım', 'galatasaray', 'fenerbahçe', 'trabzonspor', 'formula 1', 'tenis', 'güreş', 'transfer'] },
  { id: 'turk-dunyasi', label: 'Türk Dünyası', group: 'kuresel',
    trusted: ['turkdunyasi'], filtered: [...GENERAL, 'ekonomi', 'kultur', 'analiz', 'dosya'],
    keywords: ['türk dünyası', 'türk devletleri', 'türki cumhuriyet', 'azerbaycan', 'kazakistan', 'özbekistan', 'kırgızistan', 'türkmenistan', 'kktc$', 'kuzey kıbrıs', 'gagauz', 'tataristan', 'kırım tatar', 'uygur', 'türkistan', 'karabağ$', 'karabağ’', 'bakü', 'astana', 'taşkent', 'bişkek', 'orta koridor', 'türksoy', 'ahıska', 'türkmen'] },

  { id: 'finans', label: 'Finans', group: 'konu',
    trusted: ['finans', 'ekonomi', 'girisim'], filtered: GENERAL,
    keywords: ['ekonomi', 'enflasyon', 'merkez bankası', 'faiz', 'borsa', 'dolar', 'euro$', 'altın fiyat', 'ihracat', 'yatırım', 'girişim', 'bütçe', 'vergi', 'asgari ücret', 'büyüme'] },
  { id: 'kultur-sanat', label: 'Kültür-Sanat', group: 'konu',
    trusted: ['kultur'], filtered: ['gundem'],
    keywords: ['sergi', 'tiyatro', 'festival', 'sinema', 'konser', 'edebiyat', 'roman$', 'şair', 'müze', 'opera', 'bale$', 'arkeolo', 'sanatçı', 'kitap fuar'] },
  { id: 'cevre-iklim', label: 'Çevre / İklim', group: 'konu',
    trusted: ['cevre'], filtered: [...GENERAL, 'ekonomi', 'teknoloji'],
    keywords: ['iklim', 'çevre kirlili', 'çevreci', 'küresel ısınma', 'kuraklık', 'karbon', 'emisyon', 'yenilenebilir', 'güneş enerji', 'rüzgar enerji', 'rüzgâr enerji', 'sürdürülebilir', 'geri dönüşüm', 'sıfır atık', 'orman yangın', 'baraj', 'hava kirlili', 'biyoçeşitlilik', 'müsilaj', 'cop31'] },
  { id: 'universite', label: 'Üniversite', group: 'konu',
    trusted: ['universite'], filtered: [...GENERAL, 'egitim', 'teknoloji'],
    keywords: ['üniversite', 'yükseköğretim', 'yök$', 'rektör', 'akademisyen', 'öğrenci yurt', 'yüksek lisans', 'doktora', 'ösym$', 'yks$', 'dgs$', 'ales$', 'kampüs', 'fakülte'] },
  { id: 'son-dakika', label: 'Son Dakika', group: 'konu', trusted: ['sondakika', 'manset'], filtered: [], keywords: [], defaultWindow: 8 },
  { id: 'analiz', label: 'Analiz', group: 'konu',
    trusted: ['analiz'], filtered: [...GENERAL, 'ekonomi'], keywords: ['analiz', 'değerlendirme', 'görüş -', 'inceleme'], titleOnly: true, defaultWindow: 72 },
  { id: 'ozel-dosya', label: 'Özel Dosya', group: 'konu',
    trusted: ['dosya'], filtered: [...GENERAL, 'ekonomi', 'kultur'], keywords: ['özel dosya', 'dosya haber', 'özel haber', 'araştırma dosyası'], titleOnly: true, defaultWindow: 168 },
];

const GROUPS = [
  { id: 'bulten', label: 'Bültenler' },
  { id: 'sehir', label: 'Şehirler' },
  { id: 'kuresel', label: 'Küresel' },
  { id: 'konu', label: 'Konular' },
];

module.exports = { CONCEPTS, GROUPS, byId: Object.fromEntries(CONCEPTS.map(c => [c.id, c])) };
