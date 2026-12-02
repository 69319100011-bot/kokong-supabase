import { useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { SUPABASE_SETUP_SQL } from '../data/supabaseSchemaSql';
import { STORAGE_BUCKET_NAME, SUPABASE_CONFIG_INFO } from '../lib/supabaseClient';
import type { DataSourceMode } from '../types/fieldService';

interface DatabaseSetupViewProps {
  mode: DataSourceMode;
  connectionMessage: string;
  ticketCount: number;
  techCount: number;
  statusCount: number;
  onRefreshConnection: () => Promise<void>;
  onSeedSupabase: () => Promise<{ ok: boolean; message: string }>;
  onResetLocalSeed: () => void;
}

export function DatabaseSetupView({
  mode,
  connectionMessage,
  ticketCount,
  techCount,
  statusCount,
  onRefreshConnection,
  onSeedSupabase,
  onResetLocalSeed,
}: DatabaseSetupViewProps) {
  const [copied, setCopied] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedFeedback, setSeedFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleRefresh = async () => {
    setIsTesting(true);
    try {
      await onRefreshConnection();
    } finally {
      setIsTesting(false);
    }
  };

  const handleSeed = async () => {
    setIsSeeding(true);
    setSeedFeedback(null);
    try {
      const res = await onSeedSupabase();
      setSeedFeedback(res);
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-sky-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                การเชื่อมต่อ Supabase, โครงสร้างตาราง & Storage Bucket
              </h2>
            </div>
            <p className="text-xs text-slate-600">{connectionMessage}</p>
            <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px] text-slate-500">
              <span>URL: {SUPABASE_CONFIG_INFO.url}</span>
              <span aria-hidden="true">·</span>
              <span>Key: {SUPABASE_CONFIG_INFO.anonKeyMasked}</span>
              <span aria-hidden="true">·</span>
              <span>Bucket: {STORAGE_BUCKET_NAME}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isTesting}
              onClick={() => void handleRefresh()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isTesting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              ทดสอบการเชื่อมต่อ
            </button>

            <button
              type="button"
              disabled={isSeeding}
              onClick={() => void handleSeed()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-sky-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSeeding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              เติมข้อมูลตัวอย่างลง Supabase
            </button>

            <button
              type="button"
              onClick={onResetLocalSeed}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              รีเซ็ตข้อมูลในหน้าจอ
            </button>
          </div>
        </div>

        {/* สรุปตารางฐานข้อมูลและ RLS */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-xs text-slate-500">สถานะโหมดข้อมูล</div>
            <div className="mt-1 text-sm font-semibold text-slate-900">
              {mode === 'supabase_live'
                ? 'เชื่อมต่อ Supabase จริง'
                : 'โหมดข้อมูลตัวอย่างในเครื่อง'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-xs text-slate-500">ตาราง tickets</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {ticketCount} รายการ
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-xs text-slate-500">ตาราง technicians</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {techCount} คน
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="text-xs text-slate-500">ตาราง ticket_status</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {statusCount} สถานะ
            </div>
          </div>
        </div>

        {seedFeedback && (
          <div
            role="status"
            className={`mt-4 rounded-lg border px-4 py-2.5 text-xs font-medium ${
              seedFeedback.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {seedFeedback.message}
          </div>
        )}
      </section>

      {/* สคริปต์ SQL ฉบับสมบูรณ์สำหรับรันใน Supabase SQL Editor ทีเดียวจบ */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                สคริปต์ SQL สำหรับ Supabase Editor (รันครั้งเดียวจบ)
              </h3>
              <p className="text-xs text-slate-500">
                สร้าง 5 ตาราง + ข้อมูลตัวอย่าง + Enable RLS แยก 4 Policies (SELECT/INSERT/UPDATE/DELETE) + Bucket repair-images
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleCopySql()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                คัดลอกโค้ด SQL แล้ว
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                คัดลอกโค้ด SQL ทั้งหมด
              </>
            )}
          </button>
        </div>

        <pre className="max-h-[480px] overflow-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
          <code>{SUPABASE_SETUP_SQL}</code>
        </pre>
      </section>
    </div>
  );
}
