/* Sunucu ile haberleşme */

async function call(path, body) {
  let res;
  try {
    res = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  } catch {
    throw new Error('Studio sunucusuna ulaşılamadı. Başlatma penceresinin açık olduğundan emin olun.');
  }
  if (res.status === 401) { location.href = '/giris'; throw new Error('Giriş gerekli'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'İşlem tamamlanamadı');
  return data;
}

export const getConcepts = () => call('/api/concepts');
export const phone = () => call('/api/telefon');
export const deviceLink = () => call('/api/baglanti');
export const scan = options => call('/api/scan', options);
export const articles = ids => call('/api/articles', { ids });

/* Seçilen haberlere tam metni ekler */
export async function withText(stories) {
  const need = stories.filter(s => !s.paragraphs);
  const out = new Map();
  for (let i = 0; i < need.length; i += 60) {
    const { articles: list } = await articles(need.slice(i, i + 60).map(s => s.id));
    for (const a of list) out.set(a.id, a);
  }
  for (const s of need) {
    const a = out.get(s.id);
    if (!a || a.missing) continue;
    Object.assign(s, { paragraphs: a.paragraphs, textFrom: a.from, textUrl: a.url });
    // Haber sayfasındaki büyük görsel (og:image) akıştaki küçük görselden önce gelir.
    if (a.images?.length) s.images = [...new Map([...a.images, ...(s.images || [])].map(i => [i.url, i])).values()].slice(0, 16);
  }
  return stories;
}
