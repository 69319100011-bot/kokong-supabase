import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Database,
  LayoutDashboard,
  Loader2,
  Map as MapIcon,
  MessageSquare,
  Plus,
  Wrench,
} from 'lucide-react';
import { DashboardOverview } from './components/DashboardOverview';
import { DatabaseSetupView } from './components/DatabaseSetupView';
import { FieldServiceGpsView } from './components/FieldServiceGpsView';
import { LineLiffWebhookView } from './components/LineLiffWebhookView';
import { NewTicketModal } from './components/NewTicketModal';
import { PushNotificationsView } from './components/PushNotificationsView';
import { TicketDetailDrawer } from './components/TicketDetailDrawer';
import {
  SEED_NOTIFICATIONS,
  SEED_TECHNICIANS,
  SEED_TICKETS,
  SEED_TICKET_STATUSES,
  SEED_WEBHOOK_EVENTS,
} from './data/seedData';
import {
  createTicketInDb,
  deleteTicketInDb,
  getSeedBundle,
  getStatusLabelTh,
  insertWebhookEventInDb,
  loadInitialDataset,
  saveLocalSnapshot,
  seedSupabaseDatabase,
  updateTechnicianInDb,
  updateTicketInDb,
  upsertNotificationInDb,
} from './services/repairDataService';
import type {
  AppointmentNotification,
  BusinessType,
  DataSourceMode,
  LineWebhookEvent,
  RepairTicket,
  Technician,
  TechnicianStatus,
  TicketPriority,
  TicketStatusCode,
  TicketStatusMeta,
} from './types/fieldService';
import {
  buildLineStatusFlexMessage,
  computeDashboardMetrics,
  generateNextTicketCode,
} from './utils/fieldLogic';

type ActiveTab = 'dashboard' | 'gps_map' | 'line_liff' | 'notifications' | 'database';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'ภาพรวมงานซ่อม', shortLabel: 'ภาพรวม', icon: LayoutDashboard },
  { id: 'gps_map', label: 'แผนที่ GPS ช่างสนาม', shortLabel: 'GPS ช่าง', icon: MapIcon },
  {
    id: 'line_liff',
    label: 'LINE LIFF & Webhook',
    shortLabel: 'LINE LIFF',
    icon: MessageSquare,
  },
  {
    id: 'notifications',
    label: 'แจ้งเตือนนัดหมาย',
    shortLabel: 'แจ้งเตือน',
    icon: Bell,
  },
  {
    id: 'database',
    label: 'ฐานข้อมูล & SQL',
    shortLabel: 'ฐานข้อมูล',
    icon: Database,
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [statuses, setStatuses] = useState<TicketStatusMeta[]>(SEED_TICKET_STATUSES);
  const [technicians, setTechnicians] = useState<Technician[]>(SEED_TECHNICIANS);
  const [tickets, setTickets] = useState<RepairTicket[]>(SEED_TICKETS);
  const [notifications, setNotifications] =
    useState<AppointmentNotification[]>(SEED_NOTIFICATIONS);
  const [webhookEvents, setWebhookEvents] =
    useState<LineWebhookEvent[]>(SEED_WEBHOOK_EVENTS);
  const [dataMode, setDataMode] = useState<DataSourceMode>('local_sandbox');
  const [connectionMessage, setConnectionMessage] = useState(
    'กำลังเชื่อมต่อฐานข้อมูล Supabase...'
  );
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((current) => (current === msg ? null : current));
    }, 3800);
  };

  const refreshFromBackend = async () => {
    setIsLoadingData(true);
    try {
      const dataset = await loadInitialDataset();
      setStatuses(dataset.statuses);
      setTechnicians(dataset.technicians);
      setTickets(dataset.tickets);
      setNotifications(dataset.notifications);
      setWebhookEvents(dataset.webhookEvents);
      setDataMode(dataset.mode);
      setConnectionMessage(dataset.connectionMessage);
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    void refreshFromBackend();
  }, []);

  useEffect(() => {
    if (!isLoadingData) {
      saveLocalSnapshot({
        statuses,
        technicians,
        tickets,
        notifications,
        webhookEvents,
      });
    }
  }, [statuses, technicians, tickets, notifications, webhookEvents, isLoadingData]);

  const metrics = useMemo(
    () => computeDashboardMetrics(tickets, technicians),
    [tickets, technicians]
  );

  const nextTicketCode = useMemo(() => generateNextTicketCode(tickets), [tickets]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const handleChangeTicketStatus = async (
    ticketId: string,
    nextStatus: TicketStatusCode
  ) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;

    setBusyTicketId(ticketId);
    const nowIso = new Date().toISOString();
    try {
      const res = await updateTicketInDb(
        ticketId,
        { status_code: nextStatus, updated_at: nowIso },
        dataMode
      );

      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? { ...t, status_code: nextStatus, updated_at: nowIso }
            : t
        )
      );

      const tech = target.technician_id
        ? technicians.find((tc) => tc.id === target.technician_id)
        : null;
      const statusLabel = getStatusLabelTh(nextStatus, statuses);

      const lineEvent: LineWebhookEvent = {
        id: `evt-${Date.now()}`,
        ticket_id: target.id,
        event_type: 'STATUS_PUSH_UPDATE',
        line_user_id: target.customer_line_id || 'Uline_customer',
        payload_summary: buildLineStatusFlexMessage(
          target,
          statusLabel,
          tech?.name ?? null
        ),
        response_status: 'delivered',
        created_at: nowIso,
      };

      await insertWebhookEventInDb(lineEvent, dataMode);
      setWebhookEvents((prev) => [lineEvent, ...prev]);

      if (res.ok) {
        showToast(`อัปเดตสถานะ ${target.ticket_code} เป็น "${statusLabel}" และส่ง LINE แจ้งผู้แจ้งแล้ว`);
      } else {
        showToast(`อัปเดตในหน้าจอแล้ว (Supabase: ${res.errorMessage})`);
      }
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleAssignTechnician = async (
    ticketId: string,
    techId: string | null
  ) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;

    setBusyTicketId(ticketId);
    const nowIso = new Date().toISOString();
    const nextStatus: TicketStatusCode =
      techId && target.status_code === 'pending' ? 'assigned' : target.status_code;

    try {
      await updateTicketInDb(
        ticketId,
        {
          technician_id: techId,
          status_code: nextStatus,
          updated_at: nowIso,
        },
        dataMode
      );

      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                technician_id: techId,
                status_code: nextStatus,
                updated_at: nowIso,
              }
            : t
        )
      );

      const techName = techId
        ? technicians.find((tc) => tc.id === techId)?.name ?? 'ช่างภาคสนาม'
        : 'ยังไม่ระบุช่าง';
      showToast(`มอบหมายงาน ${target.ticket_code} ให้ ${techName} เรียบร้อย`);
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    const target = tickets.find((t) => t.id === ticketId);
    if (!target) return;

    setBusyTicketId(ticketId);
    try {
      await deleteTicketInDb(ticketId, dataMode);
      setTickets((prev) => prev.filter((t) => t.id !== ticketId));
      setNotifications((prev) => prev.filter((n) => n.ticket_id !== ticketId));
      showToast(`ลบใบงาน ${target.ticket_code} เรียบร้อย (ไม่ต้องรีโหลดหน้าเว็บ)`);
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleCreateTicket = async (payload: {
    title: string;
    description: string;
    business_type: BusinessType;
    priority: TicketPriority;
    customer_name: string;
    customer_phone: string;
    location_label: string;
    lat: number;
    lng: number;
    technician_id: string | null;
    image_url: string | null;
    scheduled_at: string;
  }) => {
    const nowIso = new Date().toISOString();
    const newTicket: RepairTicket = {
      id: `tkt-${Date.now()}`,
      ticket_code: nextTicketCode,
      title: payload.title,
      description: payload.description,
      business_type: payload.business_type,
      priority: payload.priority,
      status_code: payload.technician_id ? 'assigned' : 'pending',
      technician_id: payload.technician_id,
      customer_name: payload.customer_name,
      customer_phone: payload.customer_phone,
      customer_line_id: 'Uline_web_portal',
      location_label: payload.location_label,
      lat: payload.lat,
      lng: payload.lng,
      scheduled_at: payload.scheduled_at,
      image_url: payload.image_url,
      source_channel: 'web',
      created_at: nowIso,
      updated_at: nowIso,
    };

    const dbRes = await createTicketInDb(newTicket, dataMode);
    setTickets((prev) => [newTicket, ...prev]);

    if (dbRes.ok) {
      showToast(`สร้างใบแจ้งซ่อม ${newTicket.ticket_code} สำเร็จ`);
    } else {
      showToast(`บันทึกใบงาน ${newTicket.ticket_code} ในหน้าจอแล้ว`);
    }
  };

  const handleSubmitLiffTicket = async (payload: {
    title: string;
    description: string;
    business_type: BusinessType;
    priority: TicketPriority;
    customer_name: string;
    customer_phone: string;
    customer_line_id: string;
    location_label: string;
    lat: number;
    lng: number;
    image_url: string | null;
    assignedTech: Technician | null;
    etaMinutes: number;
  }): Promise<RepairTicket | null> => {
    const nowIso = new Date().toISOString();
    const ticketId = `tkt-${Date.now()}`;
    const newTicket: RepairTicket = {
      id: ticketId,
      ticket_code: nextTicketCode,
      title: payload.title,
      description: payload.description,
      business_type: payload.business_type,
      priority: payload.priority,
      status_code: payload.assignedTech ? 'assigned' : 'pending',
      technician_id: payload.assignedTech?.id ?? null,
      customer_name: payload.customer_name,
      customer_phone: payload.customer_phone,
      customer_line_id: payload.customer_line_id,
      location_label: payload.location_label,
      lat: payload.lat,
      lng: payload.lng,
      scheduled_at: new Date(Date.now() + payload.etaMinutes * 60_000).toISOString(),
      image_url: payload.image_url,
      source_channel: 'line_liff',
      created_at: nowIso,
      updated_at: nowIso,
    };

    await createTicketInDb(newTicket, dataMode);
    setTickets((prev) => [newTicket, ...prev]);

    const evt1: LineWebhookEvent = {
      id: `evt-${Date.now()}-1`,
      ticket_id: ticketId,
      event_type: 'LIFF_TICKET_CREATED',
      line_user_id: payload.customer_line_id,
      payload_summary: `รับแจ้งซ่อม "${newTicket.title}" ผ่าน LINE LIFF และจ่ายงานอัตโนมัติ`,
      response_status: 'delivered',
      created_at: nowIso,
    };
    const evt2: LineWebhookEvent = {
      id: `evt-${Date.now()}-2`,
      ticket_id: ticketId,
      event_type: 'STATUS_PUSH_UPDATE',
      line_user_id: payload.customer_line_id,
      payload_summary: buildLineStatusFlexMessage(
        newTicket,
        payload.assignedTech ? 'มอบหมายช่างแล้ว' : 'รอรับเรื่อง',
        payload.assignedTech?.name ?? null
      ),
      response_status: 'delivered',
      created_at: nowIso,
    };

    await insertWebhookEventInDb(evt1, dataMode);
    await insertWebhookEventInDb(evt2, dataMode);
    setWebhookEvents((prev) => [evt2, evt1, ...prev]);

    if (payload.assignedTech) {
      const notif: AppointmentNotification = {
        id: `notif-${Date.now()}`,
        ticket_id: ticketId,
        target_audience: 'both',
        channel: 'both',
        message: `งานใหม่จาก LINE LIFF (${newTicket.ticket_code}): ${payload.assignedTech.name} เข้าพื้นที่ ${newTicket.location_label} (~${payload.etaMinutes} นาที)`,
        scheduled_for: newTicket.scheduled_at,
        sent_at: nowIso,
        delivery_status: 'sent',
      };
      await upsertNotificationInDb(notif, dataMode);
      setNotifications((prev) => [notif, ...prev]);
    }

    showToast(`รับเรื่อง ${newTicket.ticket_code} ผ่าน LINE LIFF สำเร็จ`);
    return newTicket;
  };

  const handleCheckInTicket = async (ticketId: string, techId: string) => {
    const ticket = tickets.find((t) => t.id === ticketId);
    if (!ticket) return;
    const nowIso = new Date().toISOString();

    await updateTechnicianInDb(
      techId,
      {
        current_lat: ticket.lat,
        current_lng: ticket.lng,
        current_status: 'working',
        updated_at: nowIso,
      },
      dataMode
    );

    setTechnicians((prev) =>
      prev.map((tc) =>
        tc.id === techId
          ? {
              ...tc,
              current_lat: ticket.lat,
              current_lng: ticket.lng,
              current_status: 'working',
              updated_at: nowIso,
            }
          : tc
      )
    );

    await handleChangeTicketStatus(ticketId, 'in_progress');
  };

  const handleUpdateTechStatus = async (
    techId: string,
    status: TechnicianStatus
  ) => {
    const nowIso = new Date().toISOString();
    await updateTechnicianInDb(
      techId,
      { current_status: status, updated_at: nowIso },
      dataMode
    );
    setTechnicians((prev) =>
      prev.map((tc) =>
        tc.id === techId ? { ...tc, current_status: status, updated_at: nowIso } : tc
      )
    );
  };

  const handleCreateNotification = async (payload: {
    ticket_id: string;
    target_audience: 'technician_app' | 'customer_line' | 'both';
    message: string;
    scheduled_for: string;
    sendImmediately: boolean;
  }) => {
    const nowIso = new Date().toISOString();
    const newNotif: AppointmentNotification = {
      id: `notif-${Date.now()}`,
      ticket_id: payload.ticket_id,
      target_audience: payload.target_audience,
      channel:
        payload.target_audience === 'both'
          ? 'both'
          : payload.target_audience === 'technician_app'
          ? 'push_app'
          : 'line_push',
      message: payload.message,
      scheduled_for: payload.scheduled_for,
      sent_at: payload.sendImmediately ? nowIso : null,
      delivery_status: payload.sendImmediately ? 'sent' : 'queued',
    };

    await upsertNotificationInDb(newNotif, dataMode);
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const handleSendQueuedNotification = async (notifId: string) => {
    const existing = notifications.find((n) => n.id === notifId);
    if (!existing) return;
    const nowIso = new Date().toISOString();
    const updated: AppointmentNotification = {
      ...existing,
      sent_at: nowIso,
      delivery_status: 'sent',
    };
    await upsertNotificationInDb(updated, dataMode);
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? updated : n))
    );
  };

  const handleSeedSupabase = async () => {
    const res = await seedSupabaseDatabase();
    if (res.ok) {
      await refreshFromBackend();
    }
    return { ok: res.ok, message: res.message };
  };

  const handleResetLocalSeed = () => {
    const seed = getSeedBundle();
    setStatuses(seed.statuses);
    setTechnicians(seed.technicians);
    setTickets(seed.tickets);
    setNotifications(seed.notifications);
    setWebhookEvents(seed.webhookEvents);
    showToast('รีเซ็ตข้อมูลตัวอย่างในหน้าจอเรียบร้อย (ไม่รีโหลดเว็บ)');
  };

  const currentNavLabel =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? 'ภาพรวมงานซ่อม';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* แถบนำทางด้านข้างสำหรับหน้าจอ Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-700 text-white">
            <Wrench className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap">
            FixFlow FieldOps
          </span>
        </div>

        <nav aria-label="เมนูหลัก" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-50 text-sky-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500">
          <div className="font-medium text-slate-700">
            {dataMode === 'supabase_live'
              ? 'เชื่อมต่อ Supabase แล้ว'
              : 'โหมดข้อมูลตัวอย่าง'}
          </div>
          <div className="mt-0.5 truncate">
            นิติบุคคล · เครื่องใช้ไฟฟ้า · โรงงาน
          </div>
        </div>
      </aside>

      {/* พื้นที่หลักฝั่งขวา */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Top Bar Contract: Breadcrumb ซ้าย — ปุ่ม Action หลัก ขวา */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="font-semibold text-slate-900 lg:hidden whitespace-nowrap">
              FixFlow
            </span>
            <span className="text-slate-400 lg:hidden" aria-hidden="true">
              /
            </span>
            <span className="hidden text-slate-500 lg:inline whitespace-nowrap">
              ระบบแจ้งซ่อม & บริการภาคสนาม
            </span>
            <span className="hidden text-slate-400 lg:inline" aria-hidden="true">
              /
            </span>
            <h1 className="truncate font-semibold text-slate-900">
              {currentNavLabel}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isLoadingData && (
              <Loader2
                className="h-4 w-4 animate-spin text-sky-700"
                aria-label="กำลังโหลดข้อมูล"
              />
            )}
            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 text-xs font-medium text-white hover:bg-sky-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              แจ้งซ่อมใหม่
            </button>
          </div>
        </header>

        {/* แถบแจ้งผลการดำเนินการแบบไม่รบกวน */}
        {toastMsg && (
          <div
            role="status"
            className="mx-4 mt-4 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-medium text-sky-900 sm:mx-6"
          >
            {toastMsg}
          </div>
        )}

        <main className="mx-auto w-full max-w-[1360px] flex-1 p-4 sm:p-6">
          {activeTab === 'dashboard' && (
            <DashboardOverview
              tickets={tickets}
              technicians={technicians}
              statuses={statuses}
              metrics={metrics}
              isLoadingData={isLoadingData}
              busyTicketId={busyTicketId}
              onChangeStatus={handleChangeTicketStatus}
              onAssignTechnician={handleAssignTechnician}
              onDeleteTicket={handleDeleteTicket}
              onSelectTicket={(t) => setSelectedTicketId(t.id)}
              onOpenNewTicket={() => setIsNewModalOpen(true)}
            />
          )}

          {activeTab === 'gps_map' && (
            <FieldServiceGpsView
              tickets={tickets}
              technicians={technicians}
              statuses={statuses}
              busyTicketId={busyTicketId}
              onCheckInTicket={handleCheckInTicket}
              onUpdateTechStatus={handleUpdateTechStatus}
              onChangeTicketStatus={handleChangeTicketStatus}
            />
          )}

          {activeTab === 'line_liff' && (
            <LineLiffWebhookView
              tickets={tickets}
              technicians={technicians}
              statuses={statuses}
              webhookEvents={webhookEvents}
              nextTicketCode={nextTicketCode}
              onSubmitLiffTicket={handleSubmitLiffTicket}
            />
          )}

          {activeTab === 'notifications' && (
            <PushNotificationsView
              tickets={tickets}
              technicians={technicians}
              notifications={notifications}
              onCreateNotification={handleCreateNotification}
              onSendQueuedNotification={handleSendQueuedNotification}
            />
          )}

          {activeTab === 'database' && (
            <DatabaseSetupView
              mode={dataMode}
              connectionMessage={connectionMessage}
              ticketCount={tickets.length}
              techCount={technicians.length}
              statusCount={statuses.length}
              onRefreshConnection={refreshFromBackend}
              onSeedSupabase={handleSeedSupabase}
              onResetLocalSeed={handleResetLocalSeed}
            />
          )}
        </main>
      </div>

      {/* เมนูล่างสำหรับอุปกรณ์มือถือ (ความสูงรวมไม่เกิน 15% ของหน้าจอ) */}
      <nav
        aria-label="เมนูนำทางมือถือ"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white py-1.5 lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
                active ? 'text-sky-700' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <NewTicketModal
        isOpen={isNewModalOpen}
        nextTicketCode={nextTicketCode}
        technicians={technicians}
        onClose={() => setIsNewModalOpen(false)}
        onCreate={handleCreateTicket}
      />

      <TicketDetailDrawer
        ticket={selectedTicket}
        technicians={technicians}
        statuses={statuses}
        webhookEvents={webhookEvents}
        busyTicketId={busyTicketId}
        onClose={() => setSelectedTicketId(null)}
        onChangeStatus={handleChangeTicketStatus}
        onAssignTechnician={handleAssignTechnician}
        onDeleteTicket={handleDeleteTicket}
      />
    </div>
  );
}
