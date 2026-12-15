import QRCode from 'qrcode';
import { extractFirstHttpUrl, type DropFileCategory } from './ecosystemData';

export interface PreparedDropImage {
  dataUrl: string;
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
  name: string;
  sizeBytes: number;
  width: number;
  height: number;
}

export interface DropFileClassification {
  category: DropFileCategory;
  mime: string;
  monogram: string;
  compressibleRasterImage: boolean;
  fileName: string;
}

export const MAX_AIRDROP_FILE_BYTES = 10 * 1024 * 1024;
export const AIRDROP_ACCEPT_STRING =
  '.pdf,.xlsx,.xls,.csv,.docx,.doc,.pptx,.txt,.md,.json,.zip,.jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif,application/pdf';

const BLOCKED_EXTENSIONS = new Set([
  'html',
  'htm',
  'svg',
  'xml',
  'js',
  'mjs',
  'cjs',
  'ts',
  'jsx',
  'tsx',
  'exe',
  'bat',
  'cmd',
  'ps1',
  'sh',
  'php',
  'vbs',
  'jar',
  'msi',
  'dll',
]);

const ALLOWED_EXT_INFO: Record<
  string,
  { category: DropFileCategory; mime: string; monogram: string; compressibleRasterImage: boolean }
> = {
  jpg: { category: 'image', mime: 'image/jpeg', monogram: 'IMG', compressibleRasterImage: true },
  jpeg: { category: 'image', mime: 'image/jpeg', monogram: 'IMG', compressibleRasterImage: true },
  png: { category: 'image', mime: 'image/png', monogram: 'IMG', compressibleRasterImage: true },
  webp: { category: 'image', mime: 'image/webp', monogram: 'IMG', compressibleRasterImage: true },
  gif: { category: 'image', mime: 'image/gif', monogram: 'GIF', compressibleRasterImage: false },
  pdf: { category: 'pdf', mime: 'application/pdf', monogram: 'PDF', compressibleRasterImage: false },
  xlsx: {
    category: 'spreadsheet',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    monogram: 'XLS',
    compressibleRasterImage: false,
  },
  xls: {
    category: 'spreadsheet',
    mime: 'application/vnd.ms-excel',
    monogram: 'XLS',
    compressibleRasterImage: false,
  },
  csv: {
    category: 'spreadsheet',
    mime: 'text/csv',
    monogram: 'CSV',
    compressibleRasterImage: false,
  },
  docx: {
    category: 'document',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    monogram: 'DOC',
    compressibleRasterImage: false,
  },
  doc: {
    category: 'document',
    mime: 'application/msword',
    monogram: 'DOC',
    compressibleRasterImage: false,
  },
  pptx: {
    category: 'document',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    monogram: 'PPT',
    compressibleRasterImage: false,
  },
  txt: { category: 'document', mime: 'text/plain', monogram: 'TXT', compressibleRasterImage: false },
  md: { category: 'document', mime: 'text/markdown', monogram: 'MD', compressibleRasterImage: false },
  json: {
    category: 'document',
    mime: 'application/json',
    monogram: 'JSON',
    compressibleRasterImage: false,
  },
  zip: { category: 'archive', mime: 'application/zip', monogram: 'ZIP', compressibleRasterImage: false },
};

const MIME_TO_EXT_INFO: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-excel': 'xls',
  'text/csv': 'csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'application/json': 'json',
  'application/zip': 'zip',
  'application/x-zip-compressed': 'zip',
};

export function validateAndClassifyDropFile(file: {
  name: string;
  type: string;
  size: number;
}): DropFileClassification {
  if (file.size <= 0) {
    throw new Error(`File "${file.name}" kosong.`);
  }
  if (file.size > MAX_AIRDROP_FILE_BYTES) {
    throw new Error(`Ukuran file "${file.name}" melebihi batas maksimal 10 MB.`);
  }

  const trimmed = (file.name || '').trim();
  const dotIdx = trimmed.lastIndexOf('.');
  const extFromName =
    dotIdx > 0 && dotIdx < trimmed.length - 1 ? trimmed.slice(dotIdx + 1).toLowerCase() : '';
  const cleanMime = (file.type || '').split(';')[0].trim().toLowerCase();

  if (extFromName && BLOCKED_EXTENSIONS.has(extFromName)) {
    throw new Error(`Format .${extFromName} diblokir demi keamanan.`);
  }
  if (cleanMime === 'image/svg+xml' || cleanMime === 'text/html') {
    throw new Error('Format HTML atau SVG tidak diizinkan demi keamanan.');
  }

  const resolvedExt =
    extFromName && ALLOWED_EXT_INFO[extFromName]
      ? extFromName
      : MIME_TO_EXT_INFO[cleanMime] || '';

  if (!resolvedExt || !ALLOWED_EXT_INFO[resolvedExt]) {
    throw new Error(
      `Format file "${file.name}" belum didukung. Gunakan PDF, Excel, CSV, Word, PPTX, TXT, ZIP, atau foto.`
    );
  }

  const spec = ALLOWED_EXT_INFO[resolvedExt];
  return {
    category: spec.category,
    mime: spec.mime,
    monogram: spec.monogram,
    compressibleRasterImage: spec.compressibleRasterImage,
    fileName: trimmed || `lampiran.${resolvedExt}`,
  };
}

export function getDropFileMonogram(fileName?: string, category?: DropFileCategory): string {
  const clean = (fileName || '').trim().toLowerCase();
  const ext = clean.includes('.') ? clean.split('.').pop() || '' : '';
  if (ext && ALLOWED_EXT_INFO[ext]) {
    return ALLOWED_EXT_INFO[ext].monogram;
  }
  if (category === 'pdf') return 'PDF';
  if (category === 'spreadsheet') return 'XLS';
  if (category === 'archive') return 'ZIP';
  if (category === 'document') return 'DOC';
  return 'IMG';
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
  item: {
    content: string;
    hasImage?: boolean;
    imageUrl?: string;
    hasFile?: boolean;
    fileUrl?: string;
    fileCategory?: DropFileCategory;
  },
  origin = 'https://ditya-hub.wahidityagilar6.workers.dev'
): { text: string; kindLabel: string } {
  const targetUrl = item.fileUrl || item.imageUrl;
  if ((item.hasFile || item.hasImage) && targetUrl) {
    const base = origin.replace(/\/+$/, '');
    const absUrl = targetUrl.startsWith('http')
      ? targetUrl
      : `${base}${targetUrl.startsWith('/') ? '' : '/'}${targetUrl}`;
    const isFile = item.hasFile && item.fileCategory && item.fileCategory !== 'image';
    return {
      text: absUrl,
      kindLabel: isFile
        ? 'Pindai QR dengan kamera HP untuk membuka atau mengunduh file ini.'
        : 'Pindai QR dengan kamera HP untuk membuka dan mengunduh foto ini.',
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
