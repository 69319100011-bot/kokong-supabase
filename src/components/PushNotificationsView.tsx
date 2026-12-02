import { useState, type FormEvent } from 'react';
import { Bell, CheckCircle2, Clock, Loader2, Send } from 'lucide-react';
import type {
  AppointmentNotification,
  RepairTicket,
  Technician,
} from '../types/fieldService';

interface PushNotificationsViewProps {
  tickets: RepairTicket[];
  technicians: Technician[];
  notifications: AppointmentNotification[];
  onCreateNotification: (payload: {
    ticket_id: string;
    target_audience: 'technician_app' | 'customer_line' | 'both';
    message: string;
    scheduled_for: string;
    sendImmediately: boolean;
  }) => Promise<void>;
  onSendQueuedNotification: (notifId: string) => Promise<void>;
}

export function PushNotificationsView({
  tickets,
  technicians,
  notifications,
  onCreateNotification,
  onSendQueuedNotification,
}: PushNotificationsViewProps) {
  const openTickets = tickets.filter((t) => t.status_code !== 'completed');
  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    openTickets[0]?.id ?? tickets[0]?.id ?? ''
  );
  const [audience, setAudience] = useState<'both' | 'technician_app' | 'customer_line'>(
    'both'
  );
  const [leadMinutes, setLeadMinutes] = useState('30');
  const [customMessage, setCustomMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? null;
  const assignedTech = selectedTicket?.technician_id
    ? technicians.find((tech) => tech.id === selectedTicket.technician_id)
    : null;

  const defaultPreviewMsg = selectedTicket
    ? `แจ้งเตือนนัดหมาย ${selectedTicket.ticket_code}: เข้าซ่อม "${selectedTicket.title}" ณ ${selectedTicket.location_label}${
        assignedTech ? ` โดยช่าง ${assignedTech.name}` : ''
      }`
    : '';

  const handleSchedule = async (e: FormEvent, sendImmediately: boolean) => {
    e.preventDefault();
    if (!selectedTicket) return;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const scheduledTime = new Date(
        Date.now() + Number(leadMinutes || 30) * 60_000
      ).toISOString();
      await onCreateNotification({
        ticket_id: selectedTicket.id,
        target_audience: audience,
        message: customMessage.trim() || defaultPreviewMsg,
        scheduled_for: scheduledTime,
        sendImmediately,
      });
      setCustomMessage('');
      setFeedback(
        sendImmediately
          ? 'ส่ง Push Notification เข้าแอปช่างและ LINE ลูกค้าเรียบร้อย'
          : 'บันทึกคิวแจ้งเตือนล่วงหน้าเรียบร้อยแล้ว'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTriggerSend = async (notifId: string) => {
    setSendingId(notifId);
    setFeedback(null);
    try {
      await onSendQueuedNotification(notifId);
      setFeedback('ส่งการแจ้งเตือนนัดหมายสำเร็จ');
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* ตั้งค่าและส่งการแจ้งเตือนนัดหมาย */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3.5">
          <Bell className="h-5 w-5 text-sky-600" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              จัดการ Push Notification เวลานัดหมาย
            </h2>
            <p className="text-xs text-slate-500">
              แจ้งเตือนเข้าแอปช่างภาคสนามและส่งข้อความเข้า LINE ลูกค้าพร้อมกัน
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleSchedule(e, true)}
          className="mt-4 space-y-4"
        >
          <div>
            <label
              htmlFor="notif-ticket"
              className="block text-sm font-medium text-slate-700"
            >
              เลือกใบแจ้งซ่อมที่นัดหมาย
            </label>
            <select
              id="notif-ticket"
              value={selectedTicketId}
              onChange={(e) => setSelectedTicketId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
            >
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.ticket_code} — {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="notif-audience"
                className="block text-sm font-medium text-slate-700"
              >
                ช่องทางปลายทาง
              </label>
              <select
                id="notif-audience"
                value={audience}
                onChange={(e) =>
                  setAudience(
                    e.target.value as 'both' | 'technician_app' | 'customer_line'
                  )
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="both">ทั้งแอปช่าง + LINE ลูกค้า</option>
                <option value="technician_app">เฉพาะแอปช่างภาคสนาม</option>
                <option value="customer_line">เฉพาะ LINE ลูกค้า</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="notif-lead"
                className="block text-sm font-medium text-slate-700"
              >
                เตือนล่วงหน้า (นาที)
              </label>
              <select
                id="notif-lead"
                value={leadMinutes}
                onChange={(e) => setLeadMinutes(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="15">15 นาทีก่อนนัด</option>
                <option value="30">30 นาทีก่อนนัด</option>
                <option value="60">1 ชั่วโมงก่อนนัด</option>
                <option value="120">2 ชั่วโมงก่อนนัด</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="notif-msg"
              className="block text-sm font-medium text-slate-700"
            >
              ข้อความแจ้งเตือน
            </label>
            <textarea
              id="notif-msg"
              rows={3}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              placeholder={defaultPreviewMsg}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
            />
          </div>

          {feedback && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={isSubmitting || !selectedTicket}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60 whitespace-nowrap"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              ส่งแจ้งเตือนทันที
            </button>

            <button
              type="button"
              disabled={isSubmitting || !selectedTicket}
              onClick={(e) => void handleSchedule(e, false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              ตั้งเวลาล่วงหน้า
            </button>
          </div>
        </form>
      </section>

      {/* ประวัติและคิว Push Notifications */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3.5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              คิวและประวัติการส่งแจ้งเตือน ({notifications.length})
            </h3>
            <p className="text-xs text-slate-500">
              ตรวจสอบสถานะการส่งเข้าแอปช่างและ LINE OA
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {notifications.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              ยังไม่มีรายการแจ้งเตือนนัดหมาย
            </p>
          ) : (
            notifications.map((notif) => {
              const targetLabel =
                notif.target_audience === 'both'
                  ? 'แอปช่าง + LINE ลูกค้า'
                  : notif.target_audience === 'technician_app'
                  ? 'แอปช่างภาคสนาม'
                  : 'LINE ลูกค้า';
              const isSent = notif.delivery_status === 'sent';
              const isBusy = sendingId === notif.id;

              return (
                <div
                  key={notif.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-800">{targetLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          isSent ? 'font-medium text-emerald-700' : 'font-medium text-amber-700'
                        }
                      >
                        {isSent ? 'ส่งสำเร็จแล้ว' : 'รอถึงเวลานัดหมาย'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(notif.scheduled_for).toLocaleString('th-TH', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800">{notif.message}</p>
                  </div>

                  {!isSent && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleTriggerSend(notif.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-medium text-sky-800 hover:bg-sky-100 disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      ส่งทันที
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
