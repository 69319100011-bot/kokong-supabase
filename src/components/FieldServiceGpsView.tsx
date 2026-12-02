import { useMemo, useState } from 'react';
import {
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Minus,
  RotateCcw,
} from 'lucide-react';
import { BUSINESS_LABELS, TECH_STATUS_LABELS } from '../data/seedData';
import type {
  RepairTicket,
  Technician,
  TechnicianStatus,
  TicketStatusCode,
  TicketStatusMeta,
} from '../types/fieldService';
import { calculateDistanceKm, estimateEtaMinutes } from '../utils/fieldLogic';
import {
  getStatusLabelTh,
  getTechStatusBadgeClasses,
} from '../services/repairDataService';
import { ResilientImage } from './ResilientImage';

interface FieldServiceGpsViewProps {
  tickets: RepairTicket[];
  technicians: Technician[];
  statuses: TicketStatusMeta[];
  busyTicketId: string | null;
  onCheckInTicket: (ticketId: string, techId: string) => Promise<void>;
  onUpdateTechStatus: (techId: string, status: TechnicianStatus) => Promise<void>;
  onChangeTicketStatus: (ticketId: string, status: TicketStatusCode) => Promise<void>;
}

// ขอบเขตพิกัดภูมิศาสตร์กรุงเทพฯ-สมุทรปราการ สำหรับแปลง Lat/Lng เป็นตำแหน่งบนแผนที่ SVG
const MAP_BOUNDS = {
  minLat: 13.51,
  maxLat: 13.84,
  minLng: 100.48,
  maxLng: 100.68,
};

function projectCoords(lat: number, lng: number): { x: number; y: number } {
  const clampedLat = Math.max(MAP_BOUNDS.minLat, Math.min(MAP_BOUNDS.maxLat, lat));
  const clampedLng = Math.max(MAP_BOUNDS.minLng, Math.min(MAP_BOUNDS.maxLng, lng));

  const x =
    ((clampedLng - MAP_BOUNDS.minLng) /
      (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng)) *
      760 +
    40;
  const y =
    (1 -
      (clampedLat - MAP_BOUNDS.minLat) /
        (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat)) *
      440 +
    40;

  return { x, y };
}

export function FieldServiceGpsView({
  tickets,
  technicians,
  statuses,
  busyTicketId,
  onCheckInTicket,
  onUpdateTechStatus,
  onChangeTicketStatus,
}: FieldServiceGpsViewProps) {
  const activeTickets = useMemo(
    () => tickets.filter((t) => t.status_code !== 'completed'),
    [tickets]
  );

  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    activeTickets[0]?.id ?? tickets[0]?.id ?? ''
  );
  const [selectedTechId, setSelectedTechId] = useState<string>(
    technicians[0]?.id ?? ''
  );
  const [zoom, setZoom] = useState<number>(1);
  const [checkingInId, setCheckingInId] = useState<string | null>(null);

  const selectedTicket = useMemo(
    () =>
      tickets.find((t) => t.id === selectedTicketId) ??
      activeTickets[0] ??
      tickets[0] ??
      null,
    [tickets, activeTickets, selectedTicketId]
  );

  const selectedTech = useMemo(() => {
    if (selectedTicket?.technician_id) {
      const assigned = technicians.find((t) => t.id === selectedTicket.technician_id);
      if (assigned) return assigned;
    }
    return technicians.find((t) => t.id === selectedTechId) ?? technicians[0] ?? null;
  }, [technicians, selectedTicket, selectedTechId]);

  const routeInfo = useMemo(() => {
    if (!selectedTicket || !selectedTech) return null;
    const distanceKm = calculateDistanceKm(
      selectedTech.current_lat,
      selectedTech.current_lng,
      selectedTicket.lat,
      selectedTicket.lng
    );
    const etaMinutes = estimateEtaMinutes(distanceKm);
    return { distanceKm, etaMinutes };
  }, [selectedTicket, selectedTech]);

  const handleCheckIn = async () => {
    if (!selectedTicket || !selectedTech) return;
    setCheckingInId(selectedTicket.id);
    try {
      await onCheckInTicket(selectedTicket.id, selectedTech.id);
    } finally {
      setCheckingInId(null);
    }
  };

  const googleMapsUrl = selectedTicket
    ? `https://www.google.com/maps/dir/?api=1&destination=${selectedTicket.lat},${selectedTicket.lng}`
    : '#';

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* คอลัมน์ซ้าย: ทีมช่างภาคสนามและคิวงาน */}
      <div className="space-y-4 xl:col-span-4">
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-base font-semibold text-slate-900">
            สถานะช่างภาคสนาม ({technicians.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            เลือกช่างเพื่อดูพิกัด GPS และเส้นทางนำทางไปยังจุดนัดหมาย
          </p>

          <div className="mt-3 space-y-2.5">
            {technicians.map((tech) => {
              const isSelected = selectedTech?.id === tech.id;
              return (
                <div
                  key={tech.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    isSelected
                      ? 'border-sky-600 bg-sky-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedTechId(tech.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      {tech.avatar_url ? (
                        <ResilientImage
                          src={tech.avatar_url}
                          alt={tech.name}
                          className="h-10 w-10 rounded-full shrink-0"
                          errorLabel="ไม่มีรูป"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700">
                          {tech.name.slice(0, 2)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-slate-900">
                          {tech.name}
                        </div>
                        <div className="truncate text-xs text-slate-500">
                          {tech.specialty}
                        </div>
                      </div>
                    </button>

                    <select
                      aria-label={`สถานะของ ${tech.name}`}
                      value={tech.current_status}
                      onChange={(e) =>
                        void onUpdateTechStatus(
                          tech.id,
                          e.target.value as TechnicianStatus
                        )
                      }
                      className={`shrink-0 max-w-[126px] rounded-lg border px-2 py-1 text-[11px] font-medium ${getTechStatusBadgeClasses(
                        tech.current_status
                      )}`}
                    >
                      {(Object.keys(TECH_STATUS_LABELS) as TechnicianStatus[]).map(
                        (st) => (
                          <option key={st} value={st}>
                            {TECH_STATUS_LABELS[st]}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" aria-hidden="true" />
                      {tech.phone}
                    </span>
                    <span className="font-mono">
                      {tech.current_lat.toFixed(4)}, {tech.current_lng.toFixed(4)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-slate-900">
            งานภาคสนามที่เปิดอยู่ ({activeTickets.length})
          </h3>
          <div className="mt-3 space-y-2 max-h-72 overflow-y-auto pr-1">
            {activeTickets.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                ไม่มีงานค้างในขณะนี้
              </p>
            ) : (
              activeTickets.map((t) => {
                const isSelected = selectedTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTicketId(t.id)}
                    className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-sky-600 bg-sky-50/50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {t.ticket_code}
                      </span>
                      <span className="text-slate-600">
                        {getStatusLabelTh(t.status_code, statuses)}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs font-medium text-slate-800">
                      {t.title}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-500">
                      {t.location_label}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* คอลัมน์ขวา: แผนที่ GPS Map View และแผงควบคุมการนำทาง */}
      <div className="space-y-4 xl:col-span-8">
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                แผนที่ GPS ติดตามทีมช่าง & นำทางจุดเกิดเหตุ
              </h2>
              <p className="text-xs text-slate-500">
                คลิกที่หมุดช่าง (สีน้ำเงิน) หรือหมุดใบแจ้งซ่อม (สีส้ม/แดง) เพื่อคำนวณระยะทางและเวลาถึงหน้างาน
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="ซูมเข้าแผนที่"
                onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="ซูมออกแผนที่"
                onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="รีเซ็ตมุมมองแผนที่"
                onClick={() => setZoom(1)}
                className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* พื้นที่แผนที่ GIS Vector Interactive */}
          <div className="relative h-[430px] w-full overflow-hidden bg-slate-100">
            <svg
              viewBox="0 0 840 520"
              role="img"
              aria-label="แผนที่พิกัด GPS ช่างภาคสนามและตำแหน่งแจ้งซ่อมเขตกรุงเทพและปริมณฑล"
              className="h-full w-full select-none transition-transform duration-200"
              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            >
              {/* พื้นหลังแผนที่และกริดพิกัด */}
              <rect x="0" y="0" width="840" height="520" fill="#eef3f8" />
              {[100, 200, 300, 400].map((y) => (
                <line
                  key={`hy-${y}`}
                  x1="0"
                  y1={y}
                  x2="840"
                  y2={y}
                  stroke="#dbe4ee"
                  strokeWidth="1"
                />
              ))}
              {[140, 280, 420, 560, 700].map((x) => (
                <line
                  key={`vx-${x}`}
                  x1={x}
                  y1="0"
                  x2={x}
                  y2="520"
                  stroke="#dbe4ee"
                  strokeWidth="1"
                />
              ))}

              {/* แม่น้ำเจ้าพระยา */}
              <path
                d="M 190 0 C 215 110, 175 180, 210 265 C 245 350, 195 430, 230 520"
                fill="none"
                stroke="#bfdbfe"
                strokeWidth="26"
                strokeLinecap="round"
              />

              {/* โครงข่ายถนนหลักและทางด่วน */}
              <path
                d="M 60 140 L 790 190 M 110 280 L 760 270 M 330 30 L 390 480 M 540 20 L 630 490"
                fill="none"
                stroke="#ffffff"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d="M 60 140 L 790 190 M 110 280 L 760 270 M 330 30 L 390 480 M 540 20 L 630 490"
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />

              {/* ป้ายชื่อโซนพื้นที่ */}
              <text x="415" y="105" fontSize="11" fill="#64748b" fontWeight="500">
                ลาดพร้าว / รัชดาภิเษก
              </text>
              <text x="275" y="185" fontSize="11" fill="#64748b" fontWeight="500">
                พหลโยธิน / จตุจักร
              </text>
              <text x="430" y="255" fontSize="11" fill="#64748b" fontWeight="500">
                อโศก / สุขุมวิท 24
              </text>
              <text x="595" y="425" fontSize="11" fill="#64748b" fontWeight="500">
                บางนา / นิคมฯ บางปู
              </text>

              {/* เส้นนำทาง GPS จากช่างไปยังงานที่เลือก */}
              {selectedTech && selectedTicket && (() => {
                const start = projectCoords(
                  selectedTech.current_lat,
                  selectedTech.current_lng
                );
                const end = projectCoords(selectedTicket.lat, selectedTicket.lng);
                return (
                  <g>
                    <line
                      x1={start.x}
                      y1={start.y}
                      x2={end.x}
                      y2={end.y}
                      stroke="#0284c7"
                      strokeWidth="3.5"
                      strokeDasharray="8 6"
                      strokeLinecap="round"
                    />
                    <circle cx={start.x} cy={start.y} r="18" fill="#0284c7" fillOpacity="0.14" />
                    <circle cx={end.x} cy={end.y} r="18" fill="#dc2626" fillOpacity="0.14" />
                  </g>
                );
              })()}

              {/* หมุดใบแจ้งซ่อม */}
              {tickets.map((t) => {
                const pos = projectCoords(t.lat, t.lng);
                const isSelected = selectedTicket?.id === t.id;
                const fill =
                  t.status_code === 'completed'
                    ? '#059669'
                    : t.priority === 'urgent' || t.priority === 'high'
                    ? '#dc2626'
                    : '#d97706';
                return (
                  <g
                    key={t.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`หมุดใบงาน ${t.ticket_code} ${t.location_label}`}
                    onClick={() => setSelectedTicketId(t.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        setSelectedTicketId(t.id);
                      }
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isSelected ? 10 : 7.5}
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                    <line
                      x1={pos.x}
                      y1={pos.y - (isSelected ? 10 : 7.5)}
                      x2={pos.x}
                      y2={pos.y - 16}
                      stroke="#64748b"
                      strokeWidth="1"
                    />
                    <rect
                      x={pos.x - 30}
                      y={pos.y - 36}
                      width="60"
                      height="20"
                      rx="4"
                      fill={isSelected ? '#0f172a' : '#ffffff'}
                      stroke="#cbd5e1"
                      strokeWidth="1"
                    />
                    <text
                      x={pos.x}
                      y={pos.y - 22.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="600"
                      fill={isSelected ? '#ffffff' : '#0f172a'}
                    >
                      {t.ticket_code}
                    </text>
                  </g>
                );
              })}

              {/* หมุดช่างภาคสนาม */}
              {technicians.map((tech) => {
                const pos = projectCoords(tech.current_lat, tech.current_lng);
                const isSelected = selectedTech?.id === tech.id;
                return (
                  <g
                    key={tech.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`หมุดช่าง ${tech.name}`}
                    onClick={() => setSelectedTechId(tech.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        setSelectedTechId(tech.id);
                      }
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pos.x - 11}
                      y={pos.y - 11}
                      width="22"
                      height="22"
                      rx="6"
                      fill={isSelected ? '#0369a1' : '#1e293b'}
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                    <text
                      x={pos.x}
                      y={pos.y + 3.5}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="#ffffff"
                    >
                      ช่าง
                    </text>
                    <text
                      x={pos.x}
                      y={pos.y + 24}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="600"
                      fill="#0f172a"
                    >
                      {tech.name.split(' ')[0]}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* คำอธิบายสัญลักษณ์บนแผนที่ */}
            <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-4 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-slate-800 inline-block" />
                ตำแหน่งช่าง GPS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-rose-600 inline-block" />
                งานเร่งด่วน
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-amber-600 inline-block" />
                งานปกติ
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-emerald-600 inline-block" />
                เสร็จสิ้น
              </span>
            </div>
          </div>

          {/* แผงข้อมูลเส้นทาง GPS ของงานที่เลือก */}
          {selectedTicket && (
            <div className="border-t border-slate-200 bg-slate-50/70 p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedTicket.ticket_code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{BUSINESS_LABELS[selectedTicket.business_type]}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      สถานะ: {getStatusLabelTh(selectedTicket.status_code, statuses)}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {selectedTicket.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {selectedTicket.location_label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      ({selectedTicket.lat.toFixed(4)}, {selectedTicket.lng.toFixed(4)})
                    </span>
                  </div>
                </div>

                {routeInfo && selectedTech && (
                  <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                    <div>
                      <div className="text-[11px] text-slate-500">ระยะห่างจาก {selectedTech.name.split(' ')[0]}</div>
                      <div className="text-base font-semibold text-slate-900 tabular-nums">
                        {routeInfo.distanceKm} กม.
                      </div>
                    </div>
                    <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
                    <div>
                      <div className="text-[11px] text-slate-500">คาดการณ์ถึงหน้างาน</div>
                      <div className="text-base font-semibold text-sky-700 tabular-nums">
                        ~{routeInfo.etaMinutes} นาที
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-4 py-2 text-xs font-medium text-white hover:bg-sky-800 whitespace-nowrap shrink-0"
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  เปิดนำทาง Google Maps
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>

                {selectedTech && (
                  <button
                    type="button"
                    disabled={
                      checkingInId === selectedTicket.id ||
                      busyTicketId === selectedTicket.id
                    }
                    onClick={() => void handleCheckIn()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {checkingInId === selectedTicket.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Compass className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    )}
                    เช็คอินถึงหน้างาน & อัปเดตพิกัดช่าง
                  </button>
                )}

                {selectedTicket.status_code !== 'completed' && (
                  <button
                    type="button"
                    disabled={busyTicketId === selectedTicket.id}
                    onClick={() =>
                      void onChangeTicketStatus(selectedTicket.id, 'completed')
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    ปิดงานซ่อม (ส่งสรุปกลับ LINE ลูกค้า)
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
