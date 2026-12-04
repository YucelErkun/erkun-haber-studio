/* Kullanıcının yüklediği görseller: küçültülür ve bu bilgisayarda saklanır */

const cache = new Map();

export function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (!cache.has(src)) {
    cache.set(src, new Promise(ok => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => ok(null);
      img.src = src;
    }));
  }
  return cache.get(src);
}

export async function readImage(file, max, type) {
  if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('PNG, JPG ya da WEBP bir görsel seçin.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(type, 0.9);
  } finally { URL.revokeObjectURL(url); }
}

/* Haber görselleri Studio sunucusu üzerinden alınır (tuvale çizilebilsin diye). */
export const proxied = url => '/api/image?u=' + encodeURIComponent(url);
