/* Tarayıcıda kalıcı ayarlar ve paket arşivi */

export function loadSettings(defaults) {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem('ehs.ayarlar') || '{}') }; }
  catch { return { ...defaults }; }
}
export function saveSettings(settings) {
  try { localStorage.setItem('ehs.ayarlar', JSON.stringify(settings)); return true; } catch { return false; /* oturum boyunca geçerli */ }
}

export function loadTemplates() {
  try { return JSON.parse(localStorage.getItem('ehs.sablonlar') || '[]'); } catch { return []; }
}
export function saveTemplates(list) {
  try { localStorage.setItem('ehs.sablonlar', JSON.stringify(list)); return true; } catch { return false; }
}

function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open('erkun-haber-studio', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('paketler', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}

async function run(mode, fn) {
  const db = await open();
  return new Promise((ok, no) => {
    const tx = db.transaction('paketler', mode);
    const req = fn(tx.objectStore('paketler'));
    tx.oncomplete = () => { db.close(); ok(req.result); };
    tx.onerror = () => { db.close(); no(tx.error); };
  });
}

export const savePackage = record => run('readwrite', s => s.put(record));
export const deletePackage = id => run('readwrite', s => s.delete(id));
export const listPackages = async () => (await run('readonly', s => s.getAll())).sort((a, b) => b.createdAt - a.createdAt);
