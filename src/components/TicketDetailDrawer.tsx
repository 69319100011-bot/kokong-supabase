import { MapPin, Phone, Trash2, User, X } from 'lucide-react';
import { BUSINESS_LABELS, PRIORITY_LABELS } from '../data/seedData';
import type {
  LineWebhookEvent,
  RepairTicket,
  Technician,
  TicketStatusCode,
  TicketStatusMeta,
} from '../types/fieldService';
import { ResilientImage } from './ResilientImage';

interface TicketDetailDrawerProps {
  ticket: RepairTicket | null;
  technicians: Technician[];
  statuses: TicketStatusMeta[];
  webhookEvents: LineWebhookEvent[];
  busyTicketId: string | null;
  onClose: () => void;
  onChangeStatus: (ticketId: string, status: TicketStatusCode) => Promise<void>;
  onAssignTechnician: (ticketId: string, techId: string | null) => Promise<void>;
  onDeleteTicket: (ticketId: string) => Promise<void>;
}

export function TicketDetailDrawer({
  ticket,
  technicians,
  statuses,
  webhookEvents,
  busyTicketId,
  onClose,
  onChangeStatus,
  onAssignTechnician,
  onDeleteTicket,
}: TicketDetailDrawerProps) {
  if (!ticket) return null;

  const relatedEvents = webhookEvents.filter((e) => e.ticket_id === ticket.id);
  const isBusy = busyTicketId === ticket.id;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-ticket-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <span className="font-mono text-xs font-semibold text-sky-700">
              {ticket.ticket_code}
            </span>
            <h2
              id="drawer-ticket-title"
              className="text-base font-semibold text-slate-900"
            >
              รายละเอียดใบแจ้งซ่อม
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดรายละเอียดใบแจ้งซ่อม"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <ResilientImage
            src={ticket.image_url}
            alt={ticket.title}
            className="h-52 w-full"
          />

          <div>
            <div className="text-xs text-slate-500">
              {BUSINESS_LABELS[ticket.business_type]} ·{' '}
              {PRIORITY_LABELS[ticket.priority]}
            </div>
            <h3 className="mt-1 text-lg font-semibold text-slate-900">
              {ticket.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {ticket.description}
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>ผู้แจ้ง: {ticket.customer_name}</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <Phone className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>เบอร์ติดต่อ: {ticket.customer_phone}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>
                {ticket.location_label} ({ticket.lat.toFixed(4)},{' '}
                {ticket.lng.toFixed(4)})
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="drawer-status"
                className="block text-xs font-medium text-slate-700"
              >
                อัปเดตสถานะงาน (ส่ง LINE อัตโนมัติ)
              </label>
              <select
                id="drawer-status"
                disabled={isBusy}
                value={ticket.status_code}
                onChange={(e) =>
                  void onChangeStatus(
                    ticket.id,
                    e.target.value as TicketStatusCode
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                {statuses.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label_th}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="drawer-tech"
                className="block text-xs font-medium text-slate-700"
              >
                ช่างผู้รับผิดชอบ
              </label>
              <select
                id="drawer-tech"
                disabled={isBusy}
                value={ticket.technician_id ?? ''}
                onChange={(e) =>
                  void onAssignTechnician(
                    ticket.id,
                    e.target.value ? e.target.value : null
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="">-- ยังไม่ระบุช่าง --</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-800">
              ประวัติอัปเดต LINE Webhook ({relatedEvents.length})
            </h4>
            {relatedEvents.length === 0 ? (
              <p className="text-xs text-slate-500">
                ยังไม่มีประวัติการส่ง Webhook สำหรับใบงานนี้
              </p>
            ) : (
              <div className="space-y-2">
                {relatedEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="rounded-lg border border-slate-200 p-2.5 text-xs"
                  >
                    <div className="font-mono text-[11px] font-semibold text-sky-800">
                      {evt.event_type}
                    </div>
                    <p className="mt-0.5 text-slate-600">{evt.payload_summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            disabled={isBusy}
            onClick={async () => {
              await onDeleteTicket(ticket.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            ลบใบแจ้งซ่อมนี้
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
