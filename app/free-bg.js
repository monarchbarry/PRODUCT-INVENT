// 100% Free, Unlimited On-Device White-Background Studio Cleaner
// Lazy-loads @imgly/background-removal (isnet_quint8, ~40MB cached once by the browser)
// so initial page load stays zero-overhead and subsequent cleanups work offline for $0.

const PUBLIC_PATH = 'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/';
const CDN_URLS = [
  'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm',
  'https://esm.sh/@imgly/background-removal@1.7.0'
];

let bgLibPromise = null;

async function getRemoveBackgroundFn() {
  if (!bgLibPromise) {
    bgLibPromise = (async () => {
      let lastErr;
      for (const url of CDN_URLS) {
        try {
          const mod = await import(url);
          const fn = mod.removeBackground || mod.default;
          if (typeof fn === 'function') return fn;
        } catch (err) {
          lastErr = err;
          console.warn('FreeBG CDN failed:', url, err);
        }
      }
      throw lastErr || new Error('Could not load free cutout library (check internet for first-time download).');
    })().catch((err) => {
      bgLibPromise = null;
      throw err;
    });
  }
  return bgLibPromise;
}

async function downscaleInput(blob, maxDim = 1024) {
  const bm = await createImageBitmap(blob);
  const scale = Math.min(1, maxDim / Math.max(bm.width, bm.height));
  if (scale >= 0.99 && blob.type === 'image/jpeg') {
    if (bm.close) bm.close();
    return blob;
  }
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bm.width * scale));
  c.height = Math.max(1, Math.round(bm.height * scale));
  c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
  if (bm.close) bm.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Input resize failed'))), 'image/jpeg', 0.9));
}

function findAlphaBounds(ctx, w, h) {
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      if (data[row + x * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return { x: 0, y: 0, w, h };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

async function composeStudioCanvas(cutoutBlob, { bgHex = '#FFFFFF', maxWidth = 1600, maxHeight = 1200, padding = 0.10, shadow = true } = {}) {
  const bm = await createImageBitmap(cutoutBlob);
  const tmp = document.createElement('canvas');
  tmp.width = bm.width;
  tmp.height = bm.height;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(bm, 0, 0);
  if (bm.close) bm.close();

  const b = findAlphaBounds(tctx, tmp.width, tmp.height);

  const canvas = document.createElement('canvas');
  canvas.width = maxWidth;
  canvas.height = maxHeight;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, maxWidth, maxHeight);

  const innerW = maxWidth * (1 - padding * 2);
  const innerH = maxHeight * (1 - padding * 2);
  const scale = Math.min(innerW / b.w, innerH / b.h);
  const drawW = Math.max(1, Math.round(b.w * scale));
  const drawH = Math.max(1, Math.round(b.h * scale));
  const dx = Math.round((maxWidth - drawW) / 2);
  const dy = Math.round((maxHeight - drawH) / 2);

  if (shadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = Math.round(maxWidth * 0.022);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(maxHeight * 0.015);
    ctx.drawImage(tmp, b.x, b.y, b.w, b.h, dx, dy, drawW, drawH);
    ctx.restore();
  }

  ctx.drawImage(tmp, b.x, b.y, b.w, b.h, dx, dy, drawW, drawH);

  return new Promise((res, rej) => {
    canvas.toBlob((blob) => (blob ? res(blob) : rej(new Error('Failed to encode studio JPEG'))), 'image/jpeg', 0.88);
  });
}

async function cleanPhotoWhiteBg(sourceBlob, { style = 'white', onProgress = null } = {}) {
  if (window.AndroidBridge) {
    throw new Error('Free on-device White BG needs Chrome / Hosted PWA (https://stock-studio-monarch.web.app) or local_studio_cleaner.py on PC.');
  }

  if (onProgress) onProgress('Loading free AI cutout engine…');
  const removeBackground = await getRemoveBackgroundFn();
  const safeInput = await downscaleInput(sourceBlob, 1024);

  const cutoutBlob = await removeBackground(safeInput, {
    publicPath: PUBLIC_PATH,
    model: 'isnet_quint8',
    device: 'cpu',
    proxyToWorker: false,
    output: { format: 'image/png', quality: 0.9 },
    progress: (key, current, total) => {
      if (!onProgress || !total) return;
      const pct = Math.min(100, Math.round((current / total) * 100));
      if (String(key).includes('fetch')) {
        onProgress(`Downloading free AI model (${pct}%)…`);
      } else {
        onProgress(`Removing background (${pct}%)…`);
      }
    }
  });

  if (onProgress) onProgress('Composing white studio shot…');
  const bgHex = style === 'boutique' ? '#F5F4F0' : '#FFFFFF';
  return composeStudioCanvas(cutoutBlob, { bgHex });
}

window.StockFreeBg = {
  cleanPhoto: cleanPhotoWhiteBg
};
