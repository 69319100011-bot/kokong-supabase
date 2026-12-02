import {
  SEED_NOTIFICATIONS,
  SEED_TECHNICIANS,
  SEED_TICKETS,
  SEED_TICKET_STATUSES,
  SEED_WEBHOOK_EVENTS,
} from '../data/seedData';
import { supabaseClient } from '../lib/supabaseClient';
import type {
  AppointmentNotification,
  DataSourceMode,
  LineWebhookEvent,
  RepairTicket,
  Technician,
  TechnicianStatus,
  TicketStatusCode,
  TicketStatusMeta,
} from '../types/fieldService';

const LOCAL_STORAGE_KEY = 'fixflow_fieldops_snapshot_v1';

export interface SystemDataset {
  statuses: TicketStatusMeta[];
  technicians: Technician[];
  tickets: RepairTicket[];
  notifications: AppointmentNotification[];
  webhookEvents: LineWebhookEvent[];
  mode: DataSourceMode;
  connectionMessage: string;
}

function readLocalSnapshot(): Omit<SystemDataset, 'mode' | 'connectionMessage'> | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed.tickets) &&
      Array.isArray(parsed.technicians) &&
      Array.isArray(parsed.statuses)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLocalSnapshot(data: {
  statuses: TicketStatusMeta[];
  technicians: Technician[];
  tickets: RepairTicket[];
  notifications: AppointmentNotification[];
  webhookEvents: LineWebhookEvent[];
}): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function getSeedBundle() {
  return {
    statuses: [...SEED_TICKET_STATUSES],
    technicians: [...SEED_TECHNICIANS],
    tickets: [...SEED_TICKETS],
    notifications: [...SEED_NOTIFICATIONS],
    webhookEvents: [...SEED_WEBHOOK_EVENTS],
  };
}

/**
 * โหลดข้อมูลทั้งหมดจาก Supabase หากตารางพร้อมใช้งาน มิฉะนั้นทำงานในโหมดข้อมูลตัวอย่างอัตโนมัติ
 */
export async function loadInitialDataset(): Promise<SystemDataset> {
  try {
    const ticketRes = await supabaseClient
      .from('tickets')
      .select('*')
      .order('created_at', { ascending: false });

    if (ticketRes.error) {
      const cached = readLocalSnapshot() ?? getSeedBundle();
      return {
        ...cached,
        mode: 'local_sandbox',
        connectionMessage: `ทำงานด้วยข้อมูลตัวอย่างในเครื่อง (${ticketRes.error.message})`,
      };
    }

    const [statusRes, techRes, notifRes, webhookRes] = await Promise.all([
      supabaseClient.from('ticket_status').select('*').order('sort_order', { ascending: true }),
      supabaseClient.from('technicians').select('*').order('id', { ascending: true }),
      supabaseClient
        .from('appointment_notifications')
        .select('*')
        .order('scheduled_for', { ascending: true }),
      supabaseClient
        .from('line_webhook_events')
        .select('*')
        .order('created_at', { ascending: false }),
    ]);

    if (techRes.error || statusRes.error) {
      const errMsg =
        techRes.error?.message ||
        statusRes.error?.message ||
        'ยังไม่ได้สร้างตารางใน Supabase';
      const cached = readLocalSnapshot() ?? getSeedBundle();
      return {
        ...cached,
        mode: 'local_sandbox',
        connectionMessage: `ทำงานด้วยข้อมูลตัวอย่างในเครื่อง (${errMsg})`,
      };
    }

    const hasRemoteRows =
      (ticketRes.data && ticketRes.data.length > 0) ||
      (techRes.data && techRes.data.length > 0);

    if (!hasRemoteRows) {
      const cached = readLocalSnapshot() ?? getSeedBundle();
      return {
        ...cached,
        statuses:
          statusRes.data && statusRes.data.length > 0
            ? (statusRes.data as TicketStatusMeta[])
            : cached.statuses,
        mode: 'supabase_live',
        connectionMessage:
          'เชื่อมต่อ Supabase สำเร็จ (ตารางยังว่าง สามารถกดปุ่ม "สร้างข้อมูลตัวอย่าง" ได้ในเมนูฐานข้อมูล)',
      };
    }

    const liveData: SystemDataset = {
      statuses:
        statusRes.data && statusRes.data.length > 0
          ? (statusRes.data as TicketStatusMeta[])
          : SEED_TICKET_STATUSES,
      technicians: (techRes.data as Technician[]) ?? SEED_TECHNICIANS,
      tickets: (ticketRes.data as RepairTicket[]) ?? SEED_TICKETS,
      notifications:
        (notifRes.data as AppointmentNotification[]) ?? SEED_NOTIFICATIONS,
      webhookEvents: (webhookRes.data as LineWebhookEvent[]) ?? SEED_WEBHOOK_EVENTS,
      mode: 'supabase_live',
      connectionMessage: 'เชื่อมต่อฐานข้อมูล Supabase จริงเรียบร้อย',
    };

    saveLocalSnapshot(liveData);
    return liveData;
  } catch (err) {
    const cached = readLocalSnapshot() ?? getSeedBundle();
    const message = err instanceof Error ? err.message : 'Network error';
    return {
      ...cached,
      mode: 'local_sandbox',
      connectionMessage: `โหมดข้อมูลตัวอย่าง (${message})`,
    };
  }
}

/**
 * บันทึกใบแจ้งซ่อมใหม่ลง Supabase (พร้อมเก็บ Local Snapshot)
 */
export async function createTicketInDb(
  ticket: RepairTicket,
  mode: DataSourceMode
): Promise<{ ok: boolean; errorMessage?: string }> {
  if (mode === 'local_sandbox') return { ok: true };
  const { error } = await supabaseClient.from('tickets').insert(ticket);
  if (error) {
    return { ok: false, errorMessage: error.message };
  }
  return { ok: true };
}

/**
 * อัปเดตสถานะหรือช่างผู้รับผิดชอบใน Supabase
 */
export async function updateTicketInDb(
  ticketId: string,
  patch: Partial<
    Pick<RepairTicket, 'status_code' | 'technician_id' | 'updated_at' | 'scheduled_at'>
  >,
  mode: DataSourceMode
): Promise<{ ok: boolean; errorMessage?: string }> {
  if (mode === 'local_sandbox') return { ok: true };
  const { error } = await supabaseClient
    .from('tickets')
    .update(patch)
    .eq('id', ticketId);
  if (error) return { ok: false, errorMessage: error.message };
  return { ok: true };
}

/**
 * ลบใบแจ้งซ่อมใน Supabase (ไม่รีโหลดเว็บ)
 */
export async function deleteTicketInDb(
  ticketId: string,
  mode: DataSourceMode
): Promise<{ ok: boolean; errorMessage?: string }> {
  if (mode === 'local_sandbox') return { ok: true };
  const { error } = await supabaseClient.from('tickets').delete().eq('id', ticketId);
  if (error) return { ok: false, errorMessage: error.message };
  return { ok: true };
}

/**
 * อัปเดตสถานะหรือพิกัดช่างภาคสนาม
 */
export async function updateTechnicianInDb(
  techId: string,
  patch: Partial<Pick<Technician, 'current_status' | 'current_lat' | 'current_lng' | 'updated_at'>>,
  mode: DataSourceMode
): Promise<{ ok: boolean; errorMessage?: string }> {
  if (mode === 'local_sandbox') return { ok: true };
  const { error } = await supabaseClient
    .from('technicians')
    .update(patch)
    .eq('id', techId);
  if (error) return { ok: false, errorMessage: error.message };
  return { ok: true };
}

/**
 * บันทึกเหตุการณ์ LINE Webhook ลงฐานข้อมูล
 */
export async function insertWebhookEventInDb(
  event: LineWebhookEvent,
  mode: DataSourceMode
): Promise<{ ok: boolean; errorMessage?: string }> {
  if (mode === 'local_sandbox') return { ok: true };
  const { error } = await supabaseClient.from('line_webhook_events').insert(event);
  if (error) return { ok: false, errorMessage: error.message };
  return { ok: true };
}

/**
 * บันทึกหรืออัปเดตคิว Push Notification
 */
export async function upsertNotificationInDb(
  notif: AppointmentNotification,
  mode: DataSourceMode
): Promise<{ ok: boolean; errorMessage?: string }> {
  if (mode === 'local_sandbox') return { ok: true };
  const { error } = await supabaseClient
    .from('appointment_notifications')
    .upsert(notif, { onConflict: 'id' });
  if (error) return { ok: false, errorMessage: error.message };
  return { ok: true };
}

/**
 * ฟังก์ชั่นสร้าง/เติมข้อมูลตัวอย่างลงใน Supabase จริง (Seed Data)
 */
export async function seedSupabaseDatabase(): Promise<{
  ok: boolean;
  message: string;
  insertedCount: number;
}> {
  const seed = getSeedBundle();

  const statusRes = await supabaseClient
    .from('ticket_status')
    .upsert(seed.statuses, { onConflict: 'code' });
  if (statusRes.error) {
    return {
      ok: false,
      insertedCount: 0,
      message: `ยังไม่พบตารางใน Supabase หรือติดสิทธิ์ RLS (${statusRes.error.message}) — กรุณาคัดลอกสคริปต์ SQL ด้านล่างไปรันใน Supabase SQL Editor ก่อน`,
    };
  }

  const techRes = await supabaseClient
    .from('technicians')
    .upsert(
      seed.technicians.map((t) => ({
        ...t,
        avatar_url: null, // keep DB clean without localhost asset URLs
      })),
      { onConflict: 'id' }
    );
  if (techRes.error) {
    return {
      ok: false,
      insertedCount: 0,
      message: `ไม่สามารถเพิ่มข้อมูล technicians ได้: ${techRes.error.message}`,
    };
  }

  const ticketRes = await supabaseClient
    .from('tickets')
    .upsert(
      seed.tickets.map((t) => ({
        ...t,
        image_url: null,
      })),
      { onConflict: 'id' }
    );
  if (ticketRes.error) {
    return {
      ok: false,
      insertedCount: 0,
      message: `ไม่สามารถเพิ่มข้อมูล tickets ได้: ${ticketRes.error.message}`,
    };
  }

  await supabaseClient
    .from('appointment_notifications')
    .upsert(seed.notifications, { onConflict: 'id' });
  await supabaseClient
    .from('line_webhook_events')
    .upsert(seed.webhookEvents, { onConflict: 'id' });

  const total =
    seed.statuses.length +
    seed.technicians.length +
    seed.tickets.length +
    seed.notifications.length +
    seed.webhookEvents.length;

  return {
    ok: true,
    insertedCount: total,
    message: `นำเข้าข้อมูลตัวอย่างทั้งหมด ${total} รายการลง Supabase เรียบร้อยแล้ว`,
  };
}

export function getStatusLabelTh(
  code: TicketStatusCode,
  statuses: TicketStatusMeta[]
): string {
  return statuses.find((s) => s.code === code)?.label_th ?? code;
}

export function getTechStatusBadgeClasses(status: TechnicianStatus): string {
  switch (status) {
    case 'available':
      return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    case 'en_route':
      return 'text-indigo-700 bg-indigo-50 border-indigo-200';
    case 'working':
      return 'text-amber-700 bg-amber-50 border-amber-200';
    default:
      return 'text-slate-600 bg-slate-100 border-slate-200';
  }
}
