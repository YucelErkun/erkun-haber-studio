'use strict';

/*
 * Telefondan ya da internetten erişim için giriş kodu.
 * Bu bilgisayardan (localhost) açılan Studio kod istemez.
 * Kod: EHS_PASSWORD ortam değişkeni, yoksa ilk çalıştırmada üretilip data/erisim.json dosyasında saklanır.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = path.join(process.env.EHS_DATA || path.join(__dirname, '..', 'data'), 'erisim.json');
const DAYS = 90;
let store;

function load() {
  if (store) return store;
  try { store = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { store = {}; }
  if (!store.code) {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const pick = n => Array.from(crypto.randomBytes(n), b => abc[b % abc.length]).join('');
    store.code = `${pick(4)}-${pick(4)}`;
  }
  store.sessions = (store.sessions || []).filter(s => s.until > Date.now());
  save();
  return store;
}

function save() {
  try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(store)); }
  catch (err) { console.warn('Erişim bilgisi kaydedilemedi:', err.message); }
}

const code = () => process.env.EHS_PASSWORD || load().code;
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function same(a, b) {
  const x = crypto.createHash('sha256').update(a).digest();
  const y = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(x, y);
}

/* Yanlış kod denemeleri adres başına sınırlanır */
const tries = new Map();
function limited(ip) {
  const now = Date.now();
  const t = tries.get(ip) || { n: 0, at: now };
  if (now - t.at > 10 * 60e3) Object.assign(t, { n: 0, at: now });
  return t.n >= 8;
}
function failed(ip) { const t = tries.get(ip) || { n: 0, at: Date.now() }; t.n++; tries.set(ip, t); }

function login(given, ip) {
  if (limited(ip)) return { error: 'Çok fazla deneme yapıldı. 10 dakika sonra yeniden deneyin.', status: 429 };
  const ok = process.env.EHS_PASSWORD ? same(String(given || ''), process.env.EHS_PASSWORD) : same(norm(given), norm(code()));
  if (!ok) { failed(ip); return { error: 'Giriş kodu doğru değil.', status: 401 }; }
  tries.delete(ip);
  const token = crypto.randomBytes(24).toString('base64url');
  load().sessions.push({ hash: crypto.createHash('sha256').update(token).digest('hex'), until: Date.now() + DAYS * 86400e3 });
  store.sessions = store.sessions.slice(-50);
  save();
  return { token, maxAge: DAYS * 86400 };
}

function valid(cookieHeader) {
  const m = /(?:^|;\s*)ehs=([A-Za-z0-9_-]+)/.exec(cookieHeader || '');
  if (!m) return false;
  const hash = crypto.createHash('sha256').update(m[1]).digest('hex');
  return load().sessions.some(s => s.hash === hash && s.until > Date.now());
}

module.exports = { code, login, valid };
