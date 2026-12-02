import { STORAGE_BUCKET_NAME, supabaseClient } from '../lib/supabaseClient';

export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  savingsPercent: number;
  mimeType: string;
}

/**
 * บีบอัดไฟล์ภาพบนฝั่ง Client ด้วย Canvas ให้มีขนาดเล็กที่สุดเพื่อประหยัดพื้นที่ Storage
 */
export async function compressImageFile(
  file: File,
  options: { maxDimension?: number; targetMaxBytes?: number } = {}
): Promise<CompressedImageResult> {
  const maxDimension = options.maxDimension ?? 960;
  const targetMaxBytes = options.targetMaxBytes ?? 75 * 1024; // ~75 KB target

  if (!file.type.startsWith('image/')) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (.jpg, .png, .webp)');
  }

  const imageBitmap = await loadImageFromFile(file);
  const { targetWidth, targetHeight } = computeResizedDimensions(
    imageBitmap.width,
    imageBitmap.height,
    maxDimension
  );

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับ Canvas 2D สำหรับบีบอัดรูปภาพ');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(imageBitmap, 0, 0, targetWidth, targetHeight);

  // ทดลองบีบอัดเป็น WebP หรือ JPEG ที่คุณภาพลดลงตามลำดับเพื่อให้ได้ไฟล์เล็กที่สุด
  const preferWebp = supportsWebpExport();
  const mimeType = preferWebp ? 'image/webp' : 'image/jpeg';

  let bestBlob: Blob | null = null;
  const qualities = [0.72, 0.56, 0.42, 0.3, 0.22];

  for (const q of qualities) {
    const candidate = await canvasToBlob(canvas, mimeType, q);
    bestBlob = candidate;
    if (candidate.size <= targetMaxBytes) {
      break;
    }
  }

  if (!bestBlob) {
    throw new Error('ไม่สามารถบีบอัดไฟล์รูปภาพได้');
  }

  const dataUrl = await blobToDataUrl(bestBlob);
  const savingsPercent =
    file.size > 0
      ? Math.max(0, Math.round(((file.size - bestBlob.size) / file.size) * 100))
      : 0;

  return {
    blob: bestBlob,
    dataUrl,
    originalBytes: file.size,
    compressedBytes: bestBlob.size,
    width: targetWidth,
    height: targetHeight,
    savingsPercent,
    mimeType,
  };
}

/**
 * อัปโหลดภาพที่บีบอัดแล้วขึ้น Supabase Storage Bucket ('repair-images')
 * หาก Bucket ยังไม่เปิด anon upload หรือยังไม่ได้ Login จะ Fallback ใช้ Data URL ที่บีบอัดแล้วโดยไม่พัง
 */
export async function uploadCompressedRepairImage(
  compressed: CompressedImageResult,
  ticketCode: string
): Promise<{
  url: string;
  storageMode: 'supabase_storage' | 'local_compressed';
  notice?: string;
}> {
  const ext = compressed.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `tickets/${ticketCode.toLowerCase()}-${Date.now()}.${ext}`;

  try {
    const { error: uploadError } = await supabaseClient.storage
      .from(STORAGE_BUCKET_NAME)
      .upload(filePath, compressed.blob, {
        contentType: compressed.mimeType,
        upsert: true,
      });

    if (uploadError) {
      return {
        url: compressed.dataUrl,
        storageMode: 'local_compressed',
        notice: `บันทึกภาพแบบบีบอัดในเครื่อง (Storage: ${uploadError.message})`,
      };
    }

    const { data: publicUrlData } = supabaseClient.storage
      .from(STORAGE_BUCKET_NAME)
      .getPublicUrl(filePath);

    return {
      url: publicUrlData.publicUrl,
      storageMode: 'supabase_storage',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'อัปโหลดไม่สำเร็จ';
    return {
      url: compressed.dataUrl,
      storageMode: 'local_compressed',
      notice: `ใช้ภาพที่บีบอัดแล้วในระบบ (${msg})`,
    };
  }
}

function computeResizedDimensions(
  width: number,
  height: number,
  maxDimension: number
): { targetWidth: number; targetHeight: number } {
  if (width <= maxDimension && height <= maxDimension) {
    return { targetWidth: width, targetHeight: height };
  }
  const ratio = Math.min(maxDimension / width, maxDimension / height);
  return {
    targetWidth: Math.max(1, Math.round(width * ratio)),
    targetHeight: Math.max(1, Math.round(height * ratio)),
  };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('ไม่สามารถอ่านไฟล์ภาพที่เลือกได้'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Canvas conversion failed'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('ไม่สามารถแปลงข้อมูลภาพได้'));
      }
    };
    reader.onerror = () => reject(new Error('เกิดข้อผิดพลาดในการอ่าน Blob'));
    reader.readAsDataURL(blob);
  });
}

function supportsWebpExport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
}
