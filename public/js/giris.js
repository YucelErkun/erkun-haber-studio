document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault();
  const err = document.getElementById('err');
  err.textContent = '';
  try {
    const res = await fetch('/api/giris', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kod: document.getElementById('kod').value }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { err.textContent = data.error || 'Giriş yapılamadı.'; return; }
    location.replace('/');
  } catch { err.textContent = 'Studio\'ya ulaşılamadı. Bilgisayardaki Studio penceresi açık mı?'; }
});
