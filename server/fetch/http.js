'use strict';

const dns = require('dns').promises;
const net = require('net');

const UA = 'Mozilla/5.0 (compatible; ErkunHaberStudio/2.0; haber okuyucu)';
const MAX_BYTES = 4 * 1024 * 1024;

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
}

/* Yalnızca herkese açık web adreslerine istek atılır. */
async function assertPublic(url) {
  const u = new URL(url);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('Desteklenmeyen adres');
  if (process.env.EHS_ALLOW_LOCAL === '1') return;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const addresses = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (addresses.some(a => isPrivateIp(a.address))) throw new Error('Yerel ağ adresi engellendi');
}

function decode(buffer, contentType) {
  const head = buffer.subarray(0, 2048).toString('latin1');
  const declared = (/charset=["']?([\w-]+)/i.exec(contentType || '') || /<\?xml[^>]*encoding=["']([\w-]+)/i.exec(head) || /<meta[^>]+charset=["']?([\w-]+)/i.exec(head) || [])[1];
  try { return new TextDecoder((declared || 'utf-8').toLowerCase()).decode(buffer); }
  catch { return buffer.toString('utf8'); }
}

async function readLimited(res, max = MAX_BYTES, strict = false) {
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > max) { if (strict) throw new Error('Görsel çok büyük'); break; }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function request(url, { timeout = 9000, accept = 'text/html,application/rss+xml,application/xml;q=0.9,*/*;q=0.8', referer } = {}) {
  const signal = AbortSignal.timeout(timeout);
  let current = url;
  for (let hop = 0; hop < 5; hop++) {
    await assertPublic(current);
    const headers = { 'user-agent': UA, accept, 'accept-language': 'tr-TR,tr;q=0.9,en;q=0.5' };
    if (referer) headers.referer = referer;
    const res = await fetch(current, { signal, redirect: 'manual', headers });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      current = new URL(res.headers.get('location'), current).href;
      await res.body?.cancel();
      continue;
    }
    if (!res.ok) { await res.body?.cancel(); throw new Error('HTTP ' + res.status); }
    return res;
  }
  throw new Error('Çok fazla yönlendirme');
}

async function getText(url, options) {
  const res = await request(url, options);
  return decode(await readLimited(res), res.headers.get('content-type'));
}

/* Haber görseli: yalnızca bilinen bitmap türleri (SVG kabul edilmez). */
const IMAGE_TYPES = /^image\/(jpeg|png|webp|gif|avif)$/;
async function getImage(url) {
  const res = await request(url, { timeout: 12000, accept: 'image/avif,image/webp,image/jpeg,image/png,image/*;q=0.8', referer: new URL(url).origin + '/' });
  const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!IMAGE_TYPES.test(type)) { await res.body?.cancel(); throw new Error('Görsel değil'); }
  const buffer = await readLimited(res, 8 * 1024 * 1024, true);
  return { buffer, type };
}

/* En fazla `limit` iş aynı anda çalışır. */
async function mapLimit(list, limit, fn) {
  const out = new Array(list.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, async () => {
    while (next < list.length) { const i = next++; out[i] = await fn(list[i], i); }
  }));
  return out;
}

module.exports = { getText, getImage, mapLimit, isPrivateIp };
