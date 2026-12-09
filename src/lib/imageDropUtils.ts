import QRCode from 'qrcode';
import { extractFirstHttpUrl } from './ecosystemData';

export interface PreparedDropImage {
  dataUrl: string;
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
  name: string;
  sizeBytes: number;
  width: number;
  height: number;
}

const MAX_EDGE_PX = 1600;
const MAX_UPLOAD_BYTES = 1_500_000;
const KEEP_PNG_MAX_BYTES = 450_000;

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildDropQrPayload(
  item: { content: string; hasImage?: boolean; imageUrl?: string },
  origin = 'https://ditya-hub.wahidityagilar6.workers.dev'
): { text: string; kindLabel: string } {
  if (item.hasImage && item.imageUrl) {
    const base = origin.replace(/\/+$/, '');
    const absUrl = item.imageUrl.startsWith('http')
      ? item.imageUrl
      : `${base}${item.imageUrl.startsWith('/') ? '' : '/'}${item.imageUrl}`;
    return {
      text: absUrl,
      kindLabel: 'Pindai QR dengan kamera HP untuk membuka dan mengunduh foto ini.',
    };
  }

  const foundUrl = extractFirstHttpUrl(item.content || '');
  if (foundUrl) {
    return {
      text: foundUrl,
      kindLabel: 'Pindai QR untuk langsung membuka tautan di perangkat lain.',
    };
  }

  return {
    text: (item.content || '').slice(0, 1200),
    kindLabel: 'Pindai QR untuk menyalin isi teks ke perangkat lain.',
  };
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const b64Len = dataUrl.length - commaIdx - 1;
  return Math.floor((b64Len * 3) / 4);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Format gambar tidak dapat diproses browser.'));
    img.src = src;
  });
}

export async function compressImageForDrop(file: File): Promise<PreparedDropImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih file gambar (JPG, PNG, atau WebP).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;

  if (!origW || !origH) {
    throw new Error('Dimensi gambar tidak valid.');
  }

  const scale = Math.min(1, MAX_EDGE_PX / Math.max(origW, origH));
  const targetW = Math.max(1, Math.round(origW * scale));
  const targetH = Math.max(1, Math.round(origH * scale));

  // Keep sharp small PNG screenshots unmodified to preserve crisp text
  if (
    file.type === 'image/png' &&
    origW <= MAX_EDGE_PX &&
    origH <= MAX_EDGE_PX &&
    file.size <= KEEP_PNG_MAX_BYTES
  ) {
    return {
      dataUrl: rawDataUrl,
      mime: 'image/png',
      name: file.name || 'screenshot.png',
      sizeBytes: estimateDataUrlBytes(rawDataUrl),
      width: origW,
      height: origH,
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas browser tidak tersedia untuk kompresi gambar.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const qualities = [0.84, 0.72, 0.6];
  let bestUrl = '';
  let bestBytes = 0;

  for (const q of qualities) {
    const candidate = canvas.toDataURL('image/jpeg', q);
    const byteCount = estimateDataUrlBytes(candidate);
    bestUrl = candidate;
    bestBytes = byteCount;
    if (byteCount <= MAX_UPLOAD_BYTES) {
      break;
    }
  }

  if (bestBytes > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran gambar masih terlalu besar setelah kompresi. Pilih gambar lain.');
  }

  const baseName = (file.name || 'foto-drop').replace(/\.[^.]+$/, '');
  return {
    dataUrl: bestUrl,
    mime: 'image/jpeg',
    name: `${baseName}.jpg`,
    sizeBytes: bestBytes,
    width: targetW,
    height: targetH,
  };
}

export async function generateQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 220,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0D1528',
      light: '#FFFFFF',
    },
  });
}
