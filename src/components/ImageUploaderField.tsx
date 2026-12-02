import { useId, useRef, useState } from 'react';
import { Loader2, Trash2, UploadCloud } from 'lucide-react';
import { formatBytes } from '../utils/fieldLogic';
import {
  compressImageFile,
  uploadCompressedRepairImage,
  type CompressedImageResult,
} from '../utils/imageCompressor';
import { ResilientImage } from './ResilientImage';

interface ImageUploaderFieldProps {
  ticketCodeHint: string;
  value: string | null;
  onChange: (imageUrl: string | null) => void;
  label?: string;
}

export function ImageUploaderField({
  ticketCodeHint,
  value,
  onChange,
  label = 'อัปโหลดภาพหน้างาน (บีบอัดอัตโนมัติ)',
}: ImageUploaderFieldProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [stats, setStats] = useState<CompressedImageResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setNotice(null);

    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 960,
        targetMaxBytes: 75 * 1024,
      });
      setStats(compressed);

      const uploaded = await uploadCompressedRepairImage(compressed, ticketCodeHint);
      onChange(uploaded.url);
      if (uploaded.notice) {
        setNotice(uploaded.notice);
      } else {
        setNotice('อัปโหลดไฟล์ที่บีบอัดแล้วไปยัง Supabase Storage สำเร็จ');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบีบอัดหรืออัปโหลดรูปภาพ'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClearImage = () => {
    onChange(null);
    setStats(null);
    setNotice(null);
    setErrorMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
        {label}
      </label>

      <input
        id={inputId}
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0] ?? null;
          void handleFileChange(file);
        }}
      />

      {!value ? (
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition-colors hover:border-sky-500 hover:bg-sky-50/40 focus-visible:outline-2 focus-visible:outline-sky-600 disabled:opacity-60"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin text-sky-600" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-700">
                กำลังบีบอัดภาพให้เล็กที่สุดและอัปโหลด...
              </span>
            </>
          ) : (
            <>
              <UploadCloud className="h-6 w-6 text-sky-600" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-700">
                เลือกไฟล์ภาพจากเครื่องเพื่ออัปโหลด
              </span>
              <span className="text-xs text-slate-500">
                ระบบจะย่อความละเอียดและบีบอัดอัตโนมัติ (~75 KB) เพื่อประหยัดพื้นที่ Storage
              </span>
            </>
          )}
        </button>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
          <ResilientImage
            src={value}
            alt={`ภาพประกอบ ${ticketCodeHint}`}
            className="w-full h-44"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {stats ? (
              <div className="text-slate-600 tabular-nums">
                ขนาดเดิม {formatBytes(stats.originalBytes)} → บีบอัดเหลือ{' '}
                <span className="font-semibold text-emerald-700">
                  {formatBytes(stats.compressedBytes)}
                </span>{' '}
                (ประหยัด {stats.savingsPercent}%)
              </div>
            ) : (
              <span className="text-slate-600">แนบภาพหน้างานเรียบร้อย</span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessing}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                เปลี่ยนรูป
              </button>
              <button
                type="button"
                onClick={handleClearImage}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                ลบรูป
              </button>
            </div>
          </div>
        </div>
      )}

      {notice && !errorMsg && (
        <p className="text-xs text-slate-600">{notice}</p>
      )}

      {errorMsg && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
