import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  MapPin,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { BUSINESS_LABELS, PRIORITY_LABELS } from '../data/seedData';
import type {
  BusinessType,
  DashboardMetrics,
  RepairTicket,
  Technician,
  TicketStatusCode,
  TicketStatusMeta,
} from '../types/fieldService';
import { filterTickets } from '../utils/fieldLogic';
import { ResilientImage } from './ResilientImage';

interface DashboardOverviewProps {
  tickets: RepairTicket[];
  technicians: Technician[];
  statuses: TicketStatusMeta[];
  metrics: DashboardMetrics;
  isLoadingData: boolean;
  busyTicketId: string | null;
  onChangeStatus: (ticketId: string, nextStatus: TicketStatusCode) => Promise<void>;
  onAssignTechnician: (ticketId: string, techId: string | null) => Promise<void>;
  onDeleteTicket: (ticketId: string) => Promise<void>;
  onSelectTicket: (ticket: RepairTicket) => void;
  onOpenNewTicket: () => void;
}

export function DashboardOverview({
  tickets,
  technicians,
  statuses,
  metrics,
  isLoadingData,
  busyTicketId,
  onChangeStatus,
  onAssignTechnician,
  onDeleteTicket,
  onSelectTicket,
  onOpenNewTicket,
}: DashboardOverviewProps) {
  const [businessFilter, setBusinessFilter] = useState<BusinessType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<TicketStatusCode | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTickets = useMemo(
    () =>
      filterTickets(tickets, {
        businessType: businessFilter,
        statusCode: statusFilter,
        searchQuery,
      }),
    [tickets, businessFilter, statusFilter, searchQuery]
  );

  const techMap = useMemo(
    () => new Map(technicians.map((t) => [t.id, t])),
    [technicians]
  );

  const hasActiveFilter =
    businessFilter !== 'all' || statusFilter !== 'all' || searchQuery.trim().length > 0;

  const resetFilters = () => {
    setBusinessFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      {/* แถว KPI สรุปภาพรวม (4 คอลัมน์เต็มความกว้าง) */}
      <section aria-label="สรุปตัวชี้วัดงานซ่อม">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>ใบแจ้งซ่อมทั้งหมด</span>
              <Wrench className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-slate-900 tabular-nums">
                {metrics.totalTickets}
              </span>
              <span className="text-xs text-slate-500">รายการ</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              รอรับเรื่อง {metrics.pendingCount} · งานเร่งด่วน {metrics.urgentCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>กำลังดำเนินการภาคสนาม</span>
              <MapPin className="h-4 w-4 text-sky-600" aria-hidden="true" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-sky-700 tabular-nums">
                {metrics.activeFieldCount}
              </span>
              <span className="text-xs text-slate-500">งาน</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              ช่างพร้อมรับงาน {metrics.availableTechs} จาก {technicians.length} คน
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>เวลาเข้าถึงหน้างานเฉลี่ย</span>
              <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-slate-900 tabular-nums">
                {metrics.avgEtaMinutes}
              </span>
              <span className="text-xs text-slate-500">นาที</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              คำนวณจากพิกัด GPS ล่าสุดของทีมช่าง
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>ปิดงานสำเร็จแล้ว</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-emerald-700 tabular-nums">
                {metrics.completedCount}
              </span>
              <span className="text-xs text-slate-500">งาน</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              แจ้งอัปเดตกลับ LINE ผู้แจ้งอัตโนมัติ
            </p>
          </div>
        </div>
      </section>

      {/* แถบตัวกรองกลุ่มธุรกิจ สถานะ และการค้นหา */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label="กรองตามกลุ่มธุรกิจ"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
          >
            {(['all', 'condo', 'appliance', 'factory'] as const).map((biz) => {
              const active = businessFilter === biz;
              return (
                <button
                  key={biz}
                  type="button"
                  onClick={() => setBusinessFilter(biz)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {BUSINESS_LABELS[biz]}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-[220px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <label htmlFor="ticket-search" className="sr-only">
                ค้นหาใบแจ้งซ่อม
              </label>
              <input
                id="ticket-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหารหัส อาการ หรือชื่อลูกค้า..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ticket-status-filter" className="sr-only">
                กรองตามสถานะงาน
              </label>
              <select
                id="ticket-status-filter"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as TicketStatusCode | 'all')
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-sky-600 focus:outline-none sm:w-auto"
              >
                <option value="all">ทุกสถานะงาน</option>
                {statuses.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label_th}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                ล้างตัวกรอง
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ตารางรายการใบแจ้งซ่อม */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              รายการใบแจ้งซ่อมและคิวงานช่าง
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              แสดง {filteredTickets.length} จาก {tickets.length} รายการ
            </p>
          </div>
        </div>

        {isLoadingData ? (
          <div className="space-y-3 p-5" aria-busy="true">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-lg bg-slate-100"
              />
            ))}
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Wrench className="h-8 w-8 text-slate-300" aria-hidden="true" />
            <h3 className="mt-3 text-sm font-semibold text-slate-800">
              ไม่พบใบแจ้งซ่อมที่ตรงกับเงื่อนไข
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              ลองล้างตัวกรองหรือสร้างใบแจ้งซ่อมใหม่เข้าระบบ
            </p>
            <div className="mt-4 flex items-center gap-2">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  ล้างตัวกรอง
                </button>
              )}
              <button
                type="button"
                onClick={onOpenNewTicket}
                className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-medium text-white hover:bg-sky-800"
              >
                + แจ้งซ่อมใหม่
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* มุมมองการ์ดสำหรับหน้าจอมือถือ (ไม่ต้องเลื่อนซ้าย-ขวา) */}
            <div className="divide-y divide-slate-200 md:hidden">
              {filteredTickets.map((ticket) => {
                const isBusy = busyTicketId === ticket.id;
                return (
                  <div key={ticket.id} className="space-y-3 p-4">
                    <div className="flex items-start gap-3">
                      <ResilientImage
                        src={ticket.image_url}
                        alt={ticket.title}
                        className="h-14 w-16 shrink-0"
                        emptyLabel="ไม่มีภาพ"
                        errorLabel="โหลดภาพไม่ได้"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {ticket.ticket_code}
                          </span>
                          <span className="text-xs text-slate-500">
                            {PRIORITY_LABELS[ticket.priority]}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectTicket(ticket)}
                          className="mt-0.5 text-left text-sm font-medium text-slate-900 hover:text-sky-700"
                        >
                          {ticket.title}
                        </button>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {ticket.customer_name} · {ticket.location_label}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label={`มอบหมายช่างมือถือ ${ticket.ticket_code}`}
                        disabled={isBusy}
                        value={ticket.technician_id ?? ''}
                        onChange={(e) =>
                          void onAssignTechnician(
                            ticket.id,
                            e.target.value ? e.target.value : null
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800"
                      >
                        <option value="">-- ยังไม่ระบุช่าง --</option>
                        {technicians.map((tech) => (
                          <option key={tech.id} value={tech.id}>
                            {tech.name}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label={`สถานะมือถือ ${ticket.ticket_code}`}
                        disabled={isBusy}
                        value={ticket.status_code}
                        onChange={(e) =>
                          void onChangeStatus(
                            ticket.id,
                            e.target.value as TicketStatusCode
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800"
                      >
                        {statuses.map((st) => (
                          <option key={st.code} value={st.code}>
                            {st.label_th}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-slate-500">
                        {BUSINESS_LABELS[ticket.business_type]}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectTicket(ticket)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
                        >
                          รายละเอียด
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void onDeleteTicket(ticket.id)}
                          aria-label={`ลบใบงานมือถือ ${ticket.ticket_code}`}
                          className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700"
                        >
                          ลบ
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* มุมมองตารางสำหรับ Tablet และ Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-5 pr-3">รหัส / ภาพหน้างาน</th>
                    <th className="px-3 py-3">อาการแจ้งซ่อม & สถานที่</th>
                    <th className="px-3 py-3">กลุ่มธุรกิจ / ช่องทาง</th>
                    <th className="px-3 py-3">ช่างผู้รับผิดชอบ</th>
                    <th className="px-3 py-3">สถานะงาน (อัปเดต LINE)</th>
                    <th className="py-3 pl-3 pr-5 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredTickets.map((ticket) => {
                    const assignedTech = ticket.technician_id
                      ? techMap.get(ticket.technician_id)
                      : null;
                    const isBusy = busyTicketId === ticket.id;
                    const priorityColor =
                      ticket.priority === 'urgent'
                        ? 'text-rose-700'
                        : ticket.priority === 'high'
                        ? 'text-amber-700'
                        : 'text-slate-600';

                    return (
                      <tr
                        key={ticket.id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="py-3.5 pl-5 pr-3 align-top">
                          <div className="flex items-start gap-3">
                            <ResilientImage
                              src={ticket.image_url}
                              alt={ticket.title}
                              className="h-12 w-16 shrink-0"
                              emptyLabel="ไม่มีภาพ"
                              errorLabel="โหลดภาพไม่ได้"
                            />
                            <div>
                              <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                {ticket.ticket_code}
                              </div>
                              <div className={`mt-1 flex items-center gap-1 text-xs font-medium ${priorityColor}`}>
                                {ticket.priority === 'urgent' && (
                                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>{PRIORITY_LABELS[ticket.priority]}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 align-top max-w-xs">
                          <button
                            type="button"
                            onClick={() => onSelectTicket(ticket)}
                            className="text-left font-medium text-slate-900 hover:text-sky-700 hover:underline"
                          >
                            {ticket.title}
                          </button>
                          <div className="mt-1 text-xs text-slate-500">
                            {ticket.customer_name} · {ticket.location_label}
                          </div>
                        </td>

                        <td className="px-3 py-3.5 align-top text-xs text-slate-600">
                          <div className="font-medium text-slate-800">
                            {BUSINESS_LABELS[ticket.business_type]}
                          </div>
                          <div className="mt-1 text-slate-500">
                            {ticket.source_channel === 'line_liff'
                              ? 'ผ่าน LINE LIFF'
                              : ticket.source_channel === 'call_center'
                              ? 'ศูนย์บริการโทรแจ้ง'
                              : 'เว็บพอร์ทัล'}
                          </div>
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <label htmlFor={`assign-${ticket.id}`} className="sr-only">
                            มอบหมายช่างสำหรับ {ticket.ticket_code}
                          </label>
                          <select
                            id={`assign-${ticket.id}`}
                            disabled={isBusy}
                            value={ticket.technician_id ?? ''}
                            onChange={(e) =>
                              void onAssignTechnician(
                                ticket.id,
                                e.target.value ? e.target.value : null
                              )
                            }
                            className="w-44 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-sky-600 focus:outline-none disabled:opacity-60"
                          >
                            <option value="">-- ยังไม่ระบุช่าง --</option>
                            {technicians.map((tech) => (
                              <option key={tech.id} value={tech.id}>
                                {tech.name}
                              </option>
                            ))}
                          </select>
                          {assignedTech && (
                            <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                              โทร {assignedTech.phone}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <div className="flex items-center gap-2">
                            <label htmlFor={`status-${ticket.id}`} className="sr-only">
                              สถานะใบงาน {ticket.ticket_code}
                            </label>
                            <select
                              id={`status-${ticket.id}`}
                              disabled={isBusy}
                              value={ticket.status_code}
                              onChange={(e) =>
                                void onChangeStatus(
                                  ticket.id,
                                  e.target.value as TicketStatusCode
                                )
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-sky-600 focus:outline-none disabled:opacity-60"
                            >
                              {statuses.map((st) => (
                                <option key={st.code} value={st.code}>
                                  {st.label_th}
                                </option>
                              ))}
                            </select>
                            {isBusy && (
                              <Loader2
                                className="h-4 w-4 animate-spin text-sky-600"
                                aria-label="กำลังบันทึก"
                              />
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 pl-3 pr-5 align-top text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectTicket(ticket)}
                              aria-label={`ดูรายละเอียด ${ticket.ticket_code}`}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void onDeleteTicket(ticket.id)}
                              aria-label={`ลบใบงาน ${ticket.ticket_code}`}
                              className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
