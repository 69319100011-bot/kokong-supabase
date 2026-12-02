import type {
  BusinessType,
  DashboardMetrics,
  RepairTicket,
  Technician,
  TicketStatusCode,
} from '../types/fieldService';

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * คำนวณระยะทางเป็นกิโลเมตรระหว่างพิกัด GPS สองจุดด้วยสูตร Haversine
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

/**
 * ประมาณเวลาเดินทาง (ETA) ในเขตเมือง/ปริมณฑลเป็นนาที
 */
export function estimateEtaMinutes(distanceKm: number, avgSpeedKmh = 28): number {
  if (distanceKm <= 0) return 1;
  const safeSpeed = avgSpeedKmh > 0 ? avgSpeedKmh : 28;
  return Math.max(2, Math.round((distanceKm / safeSpeed) * 60));
}

/**
 * คัดเลือกช่างภาคสนามที่เหมาะสมและอยู่ใกล้จุดเกิดเหตุมากที่สุดอัตโนมัติ (สำหรับ LINE Webhook Dispatch)
 */
export function findNearestTechnician(
  technicians: Technician[],
  ticketLat: number,
  ticketLng: number,
  businessType: BusinessType
): { technician: Technician | null; distanceKm: number; etaMinutes: number } {
  const candidates = technicians.filter((t) => t.current_status !== 'off_duty');
  if (candidates.length === 0) {
    return { technician: null, distanceKm: 0, etaMinutes: 0 };
  }

  const scored = candidates.map((tech) => {
    const dist = calculateDistanceKm(
      tech.current_lat,
      tech.current_lng,
      ticketLat,
      ticketLng
    );
    const specialtyMatch =
      tech.business_focus === businessType || tech.business_focus === 'all';
    const availabilityBonus = tech.current_status === 'available' ? 0 : 12;
    const focusPenalty = specialtyMatch ? 0 : 15;
    return {
      tech,
      dist,
      score: dist + availabilityBonus + focusPenalty,
    };
  });

  scored.sort((a, b) => a.score - b.score);
  const best = scored[0];
  return {
    technician: best.tech,
    distanceKm: best.dist,
    etaMinutes: estimateEtaMinutes(best.dist),
  };
}

/**
 * คำนวณ KPI ภาพรวมสำหรับแดชบอร์ด
 */
export function computeDashboardMetrics(
  tickets: RepairTicket[],
  technicians: Technician[]
): DashboardMetrics {
  let pendingCount = 0;
  let activeFieldCount = 0;
  let completedCount = 0;
  let urgentCount = 0;
  let etaSum = 0;
  let etaCount = 0;

  const techMap = new Map(technicians.map((t) => [t.id, t]));

  for (const t of tickets) {
    if (t.status_code === 'pending') pendingCount += 1;
    if (
      t.status_code === 'assigned' ||
      t.status_code === 'en_route' ||
      t.status_code === 'in_progress'
    ) {
      activeFieldCount += 1;
    }
    if (t.status_code === 'completed') completedCount += 1;
    if (t.priority === 'urgent' || t.priority === 'high') {
      if (t.status_code !== 'completed') urgentCount += 1;
    }

    if (t.technician_id && t.status_code !== 'completed') {
      const assignedTech = techMap.get(t.technician_id);
      if (assignedTech) {
        const dist = calculateDistanceKm(
          assignedTech.current_lat,
          assignedTech.current_lng,
          t.lat,
          t.lng
        );
        etaSum += estimateEtaMinutes(dist);
        etaCount += 1;
      }
    }
  }

  const availableTechs = technicians.filter(
    (tech) => tech.current_status === 'available'
  ).length;

  return {
    totalTickets: tickets.length,
    pendingCount,
    activeFieldCount,
    completedCount,
    urgentCount,
    availableTechs,
    avgEtaMinutes: etaCount > 0 ? Math.round(etaSum / etaCount) : 15,
  };
}

export interface TicketFilterCriteria {
  businessType: BusinessType | 'all';
  statusCode: TicketStatusCode | 'all';
  searchQuery: string;
}

/**
 * กรองใบแจ้งซ่อมตามกลุ่มธุรกิจ สถานะ และคำค้นหา
 */
export function filterTickets(
  tickets: RepairTicket[],
  criteria: TicketFilterCriteria
): RepairTicket[] {
  const q = criteria.searchQuery.trim().toLowerCase();
  return tickets.filter((ticket) => {
    if (
      criteria.businessType !== 'all' &&
      ticket.business_type !== criteria.businessType
    ) {
      return false;
    }
    if (
      criteria.statusCode !== 'all' &&
      ticket.status_code !== criteria.statusCode
    ) {
      return false;
    }
    if (q.length > 0) {
      const haystack = [
        ticket.ticket_code,
        ticket.title,
        ticket.customer_name,
        ticket.location_label,
        ticket.description,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * สร้างรหัสใบแจ้งซ่อมถัดไป เช่น FX-2606
 */
export function generateNextTicketCode(tickets: RepairTicket[]): string {
  let maxNum = 2600;
  for (const t of tickets) {
    const match = t.ticket_code.match(/FX-(\d+)/i);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  return `FX-${maxNum + 1}`;
}

/**
 * สร้างข้อความ Flex Notification สำหรับส่งกลับเข้า LINE ผู้แจ้งซ่อมอัตโนมัติ
 */
export function buildLineStatusFlexMessage(
  ticket: RepairTicket,
  statusLabel: string,
  technicianName: string | null
): string {
  const techPart = technicianName
    ? `ช่างผู้รับผิดชอบ: ${technicianName}`
    : 'กำลังจัดสรรช่างที่ใกล้ที่สุด';
  return `[LINE Flex Reply] ใบงาน ${ticket.ticket_code} "${ticket.title}" อัปเดตสถานะเป็น "${statusLabel}" (${techPart})`;
}

/**
 * แปลงขนาดไฟล์เป็นหน่วย B / KB / MB
 */
export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
