/* Yüzeyler (zemin tonu), vurgu renkleri ve konsept kimlikleri */

export const SURFACES = {
  gece:     { label: 'Gece',     bg: '#0A0D14', panel: '#131A2A', ink: '#F6F8FC', soft: '#D5DBE8', muted: '#8C97AE', rule: '#242D42' },
  lacivert: { label: 'Lacivert', bg: '#0A1536', panel: '#14234F', ink: '#F4F7FF', soft: '#D2DCF5', muted: '#93A4CE', rule: '#263870' },
  grafit:   { label: 'Grafit',   bg: '#141518', panel: '#202226', ink: '#F5F5F6', soft: '#D6D7DB', muted: '#9597A0', rule: '#32343B' },
  siyah:    { label: 'Siyah',    bg: '#000000', panel: '#141414', ink: '#FFFFFF', soft: '#E2E2E2', muted: '#9A9A9A', rule: '#2B2B2B' },
  bordo:    { label: 'Bordo',    bg: '#2A0712', panel: '#43101F', ink: '#FFF5F6', soft: '#F0D5DA', muted: '#C08F9A', rule: '#5C1C2D' },
  orman:    { label: 'Koyu yeşil', bg: '#06211D', panel: '#0F352E', ink: '#F2FBF8', soft: '#CFE8E1', muted: '#86B0A5', rule: '#1B4A41' },
  krem:     { label: 'Krem',     bg: '#F1EBE0', panel: '#E5DCCB', ink: '#191512', soft: '#37302A', muted: '#71675C', rule: '#D2C7B4' },
  beyaz:    { label: 'Beyaz',    bg: '#FFFFFF', panel: '#EFF2F8', ink: '#0B1020', soft: '#252D42', muted: '#5F687E', rule: '#DCE1EC' },
};

export const ACCENTS = {
  konsept: null,
  kirmizi: '#E5233D',
  bordo: '#B3173A',
  mavi: '#2F6BFF',
  kobalt: '#1B4FD8',
  turkuaz: '#1597B8',
};

const SANS = '"EHS Sans", system-ui, sans-serif';
const SERIF = '"EHS Serif", Georgia, serif';

const base = { accent: '#E5233D', second: '#2F6BFF', head: SANS, body: SANS, weight: 800, motif: 'sutun', cover: 'manset', upper: false };

const CITY = { motif: 'sehir', cover: 'manset', line: 'Şehir gündemi' };

const STYLES = {
  genel: { line: 'Günün toplam akışı', cover: 'dizin' },
  turkiye: { line: 'Türkiye gündemi', cover: 'dizin' },
  populer: { line: 'En çok konuşulanlar', cover: 'dizin' },
  ankara: { ...CITY }, istanbul: { ...CITY, accent: '#2F6BFF', second: '#E5233D' },
  izmir: { ...CITY, accent: '#1597B8', second: '#E5233D' }, antalya: { ...CITY },
  teknoloji: { line: 'Dünyadan teknoloji, bilim ve savunma', accent: '#3D7BFF', second: '#E5233D', motif: 'nokta', cover: 'manset' },
  spor: { line: 'Sahadan son durum', accent: '#FF2D46', weight: 900, motif: 'egik', cover: 'blok', upper: true },
  'turk-dunyasi': { line: 'Türk dünyasından haberler', accent: '#1597B8', second: '#E5233D', motif: 'kemer', cover: 'editoryal' },
  finans: { line: 'Ekonomi, piyasalar ve girişim', accent: '#4A82F0', second: '#9FB2DA', motif: 'sutun', cover: 'blok', weight: 700 },
  'kultur-sanat': { line: 'Kültür ve sanat seçkisi', accent: '#D8435E', second: '#6F8FE8', head: SERIF, body: SERIF, weight: 700, motif: 'cerceve', cover: 'editoryal' },
  'cevre-iklim': { line: 'Çevre, enerji ve iklim', accent: '#3A9FB0', second: '#5C7FD6', weight: 700, motif: 'halka', cover: 'manset' },
  universite: { line: 'Kampüs ve akademi gündemi', accent: '#2F6BFF', second: '#E5233D', motif: 'nokta', cover: 'blok' },
  'son-dakika': { line: 'Gelişen haberler', weight: 900, motif: 'egik', cover: 'blok' },
  analiz: { line: 'Arka plan ve değerlendirme', accent: '#2F6BFF', second: '#E5233D', head: SERIF, body: SERIF, weight: 700, motif: 'cerceve', cover: 'editoryal' },
  'ozel-dosya': { line: 'Dosya', head: SERIF, body: SERIF, weight: 700, motif: 'cerceve', cover: 'editoryal' },
};

export function themeFor(conceptId, settings) {
  const style = { ...base, ...(STYLES[conceptId] || {}) };
  const surface = SURFACES[settings.surface] || SURFACES.gece;
  const accent = ACCENTS[settings.accent] || style.accent;
  const second = accent === style.second ? style.accent : style.second;
  const theme = { ...surface, ...style, accent, second, light: settings.surface === 'beyaz' || settings.surface === 'krem' };
  if (settings.font === 'duz') theme.head = theme.body = SANS;
  if (settings.font === 'serif') { theme.head = theme.body = SERIF; theme.weight = 700; }
  return theme;
}
