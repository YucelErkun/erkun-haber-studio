/* Haber listesi görünümü ve filtreleri */

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeUrl = u => (/^https?:\/\//i.test(u) ? esc(u) : '#');

export function ago(t) {
  const m = Math.max(1, Math.round((Date.now() - t) / 60000));
  if (m < 60) return `${m} dk önce`;
  if (m < 24 * 60) return `${Math.round(m / 60)} saat önce`;
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
}

/* Takip edilen kelimeler: haber başlığında ya da özetinde geçerse en üste çıkar */
export const watchWords = str => String(str || '').split(',').map(w => w.trim().toLocaleLowerCase('tr')).filter(w => w.length > 1);

export function visible(items, f) {
  const q = f.search.toLocaleLowerCase('tr');
  const watch = f.watch || [];
  for (const s of items) {
    const text = `${s.title} ${s.description}`.toLocaleLowerCase('tr');
    s.watched = watch.find(w => text.includes(w)) || '';
  }
  return items
    .filter(s => (!f.category || s.category === f.category) && (!f.multi || s.coverage > 1) && (!q || `${s.title} ${s.description} ${s.sources.map(x => x.name).join(' ')}`.toLocaleLowerCase('tr').includes(q)))
    .sort((a, b) => (!!b.watched - !!a.watched) || b[f.sort] - a[f.sort] || b.popularity - a.popularity);
}

const spread = n => `<span class="spread" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const proxied = url => '/api/image?u=' + encodeURIComponent(url);

const card = (s, order) => `
  <article class="story${order ? ' selected' : ''}" data-id="${esc(s.id)}" tabindex="0" role="checkbox" aria-checked="${!!order}" aria-label="${esc(s.title)}">
    <div class="ph${s.images?.length ? '' : ' none'}">
      ${s.images?.length ? `<img src="${esc(proxied(s.images[0].url))}" alt="" loading="lazy" decoding="async">` : ''}
      <span class="alt">${esc(s.category)}</span>
      <span class="pickmark" aria-hidden="true">${order || ''}</span>
      ${s.watched ? `<span class="flag watch">Takip: ${esc(s.watched)}</span>` : s.breaking ? '<span class="flag">Son dakika</span>' : ''}
    </div>
    <div class="body">
      <h3>${esc(s.title)}</h3>
      ${s.description ? `<p>${esc(s.description)}</p>` : ''}
      <div class="meta">
        <span>${spread(s.coverage)}<b>${s.coverage}</b> kaynak</span>
        <span>${esc(s.category)}</span>
        <span>${ago(s.published)}</span>
      </div>
      <details>
        <summary>Kaynaklar</summary>
        ${s.sources.map(x => `<a href="${safeUrl(x.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(x.name)}</b>${esc(x.title)}</a>`).join('')}
      </details>
    </div>
  </article>`;

const skeleton = () => Array.from({ length: 8 }, () => '<div class="story skeleton" aria-hidden="true"><div class="ph"></div><div class="body"><div class="line"></div><div class="line" style="width:70%"></div><div class="line" style="width:40%"></div></div></div>').join('');

export function renderNews(el, { items, shown, selection, scanned, loading }) {
  const order = [...selection];
  if (loading) el.innerHTML = skeleton();
  else if (!scanned) el.innerHTML = '<div class="blank"><h2>Önce bir konu seçin</h2><p>Konu adımında seçtiğiniz başlık için haberler burada listelenir.</p></div>';
  else if (!items.length) el.innerHTML = '<div class="blank"><h2>Bu aralıkta haber bulunamadı</h2><p>Zaman aralığını genişletip yeniden tarayın ya da internet bağlantınızı kontrol edin.</p></div>';
  else if (!shown.length) el.innerHTML = '<div class="blank"><h2>Filtreye uyan haber yok</h2><p>Aramayı ya da kategori filtresini temizleyin.</p></div>';
  else el.innerHTML = shown.map(s => card(s, order.indexOf(s.id) + 1)).join('');
}
