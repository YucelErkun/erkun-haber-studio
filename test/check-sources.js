'use strict';
/* Bu bilgisayardan her kaynağa ulaşılıp ulaşılamadığını listeler: npm run kontrol */
const sources = require('../server/config/sources');
const { fetchFeed } = require('../server/fetch/feed');
const { mapLimit } = require('../server/fetch/http');

(async () => {
  let ok = 0;
  await mapLimit(sources, 10, async s => {
    try {
      const items = await fetchFeed(s);
      ok++;
      const newest = Math.max(...items.filter(i => i.dated).map(i => i.published), 0);
      const days = newest ? Math.round((Date.now() - newest) / 86400e3) : null;
      console.log(`${days > 7 ? 'ESKİ ' : 'TAMAM'}  ${s.name.padEnd(18)} ${String(items.length).padStart(3)} haber  ${s.url}`);
    } catch (e) { console.log(`HATA   ${s.name.padEnd(18)} ${e.message}  ${s.url}`); }
  });
  console.log(`\n${ok}/${sources.length} akış yanıt verdi.`);
})();
