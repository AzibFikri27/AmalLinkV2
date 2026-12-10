const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.8;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The image could not be loaded.'));
    img.src = src;
  });
}

function dataUrlByteSize(dataUrl) {
  const marker = dataUrl.indexOf(',');
  return marker < 0 ? 0 : dataUrl.length - marker - 1;
}

export async function resizeImageFile(file) {
  if (!file) throw new Error('Choose an image file.');

  const source = await readFileAsDataUrl(file);
  const img = await loadImage(source);

  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  const outWidth = Math.max(1, Math.round(width * scale));
  const outHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const context = canvas.getContext('2d');
  context.drawImage(img, 0, 0, outWidth, outHeight);

  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

/*
 * Payment QR images need square, high-contrast output so they stay scannable.
 * Cover images keep the resize path above unchanged.
 */
const QR_MAX_DIMENSION = 800;
const QR_MAX_BYTES = 200 * 1024;
const QR_QUALITIES = [0.92, 0.88, 0.84];

export async function resizeQrImageFile(file) {
  if (!file) throw new Error('Choose a QR image file.');

  let source;
  try {
    source = await readFileAsDataUrl(file);
  } catch {
    throw new Error('That file could not be read. Choose a JPEG, PNG or WebP image of the QR code.');
  }
  let img;
  try {
    img = await loadImage(source);
  } catch {
    throw new Error('That file is not a readable image. Choose a JPEG, PNG or WebP picture of the QR code.');
  }

  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new Error('That image has no usable dimensions. Choose a clearer picture of the QR code.');
  }

  // Pad to a square so the QR is not warped when it is drawn on the canvas.
  const side = Math.min(QR_MAX_DIMENSION, Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('This browser could not process the QR image. Try a different browser.');
  }

  // White background: QR reading relies on the quiet zone, and JPEG has no alpha.
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, side, side);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  const fit = Math.min(side / width, side / height);
  const drawWidth = Math.round(width * fit);
  const drawHeight = Math.round(height * fit);
  context.drawImage(img, Math.round((side - drawWidth) / 2), Math.round((side - drawHeight) / 2), drawWidth, drawHeight);

  for (const quality of QR_QUALITIES) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrlByteSize(dataUrl) <= QR_MAX_BYTES) return dataUrl;
  }

  throw new Error(
    'That QR code is too detailed to save under 200KB while staying sharp. Use a simpler image or try a smaller picture.'
  );
}
