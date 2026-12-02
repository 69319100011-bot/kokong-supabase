import { useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { BUSINESS_LABELS } from '../data/seedData';
import type {
  BusinessType,
  Technician,
  TicketPriority,
} from '../types/fieldService';
import { findNearestTechnician } from '../utils/fieldLogic';
import { ImageUploaderField } from './ImageUploaderField';

interface NewTicketModalProps {
  isOpen: boolean;
  nextTicketCode: string;
  technicians: Technician[];
  onClose: () => void;
  onCreate: (payload: {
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
  }) => Promise<void>;
}

export function NewTicketModal({
  isOpen,
  nextTicketCode,
  technicians,
  onClose,
  onCreate,
}: NewTicketModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [businessType, setBusinessType] = useState<BusinessType>('condo');
  const [priority, setPriority] = useState<TicketPriority>('normal');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [technicianId, setTechnicianId] = useState<string>('auto');
  const [scheduledOffsetMin, setScheduledOffsetMin] = useState('60');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !customerName.trim() || !locationLabel.trim()) {
      setErrorMsg('กรุณากรอกอาการแจ้งซ่อม ชื่อผู้ติดต่อ และสถานที่ให้ครบถ้วน');
      return;
    }

    setErrorMsg(null);
    setIsSaving(true);
    try {
      // พิกัดพื้นที่บริการกรุงเทพฯ ตามกลุ่มธุรกิจ
      const defaultCoords =
        businessType === 'factory'
          ? { lat: 13.558, lng: 100.645 }
          : businessType === 'appliance'
          ? { lat: 13.775, lng: 100.585 }
          : { lat: 13.735, lng: 100.562 };

      let resolvedTechId: string | null = null;
      if (technicianId === 'auto') {
        const nearest = findNearestTechnician(
          technicians,
          defaultCoords.lat,
          defaultCoords.lng,
          businessType
        );
        resolvedTechId = nearest.technician?.id ?? null;
      } else if (technicianId) {
        resolvedTechId = technicianId;
      }

      const scheduledAt = new Date(
        Date.now() + Number(scheduledOffsetMin || 60) * 60_000
      ).toISOString();

      await onCreate({
        title: title.trim(),
        description: description.trim() || title.trim(),
        business_type: businessType,
        priority,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim() || '-',
        location_label: locationLabel.trim(),
        lat: defaultCoords.lat,
        lng: defaultCoords.lng,
        technician_id: resolvedTechId,
        image_url: imageUrl,
        scheduled_at: scheduledAt,
      });

      // ล้างค่าในฟอร์มแทนการรีโหลดเว็บ
      setTitle('');
      setDescription('');
      setCustomerName('');
      setCustomerPhone('');
      setLocationLabel('');
      setImageUrl(null);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกใบแจ้งซ่อมได้'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-ticket-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="new-ticket-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              สร้างใบแจ้งซ่อมใหม่ ({nextTicketCode})
            </h2>
            <p className="text-xs text-slate-500">
              บันทึกข้อมูลลง Supabase และแจ้งเตือนช่างภาคสนามทันที
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างแจ้งซ่อมใหม่"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-biz"
                className="block text-sm font-medium text-slate-700"
              >
                กลุ่มธุรกิจ
              </label>
              <select
                id="modal-biz"
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="condo">{BUSINESS_LABELS.condo}</option>
                <option value="appliance">{BUSINESS_LABELS.appliance}</option>
                <option value="factory">{BUSINESS_LABELS.factory}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="modal-priority"
                className="block text-sm font-medium text-slate-700"
              >
                ความเร่งด่วน
              </label>
              <select
                id="modal-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="low">ปกติ (ต่ำ)</option>
                <option value="normal">ปานกลาง</option>
                <option value="high">เร่งด่วน</option>
                <option value="urgent">วิกฤต (ด่วนที่สุด)</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="modal-title"
              className="block text-sm font-medium text-slate-700"
            >
              หัวข้ออาการเสีย *
            </label>
            <input
              id="modal-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น ปั๊มน้ำแรงดันตก / แอร์ไม่เย็น / ท่อน้ำรั่ว"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="modal-desc"
              className="block text-sm font-medium text-slate-700"
            >
              รายละเอียดเพิ่มเติม
            </label>
            <textarea
              id="modal-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="อาการที่พบ รหัส error หรืออุปกรณ์ที่ต้องเตรียม"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-customer"
                className="block text-sm font-medium text-slate-700"
              >
                ชื่อผู้แจ้ง / ลูกค้า *
              </label>
              <input
                id="modal-customer"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="เช่น คุณธนพร หรือ นิติบุคคลฯ"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="modal-phone"
                className="block text-sm font-medium text-slate-700"
              >
                เบอร์โทรติดต่อ
              </label>
              <input
                id="modal-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="08X-XXX-XXXX"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="modal-location"
              className="block text-sm font-medium text-slate-700"
            >
              สถานที่ / อาคาร / เลขห้อง *
            </label>
            <input
              id="modal-location"
              type="text"
              required
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              placeholder="เช่น คอนโดสุขุมวิท 24 ห้อง 1102 / โรงงานโซน B"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="modal-tech"
                className="block text-sm font-medium text-slate-700"
              >
                มอบหมายช่างภาคสนาม
              </label>
              <select
                id="modal-tech"
                value={technicianId}
                onChange={(e) => setTechnicianId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="auto">เลือกช่างที่ใกล้ที่สุดอัตโนมัติ (GPS)</option>
                <option value="">ยังไม่ระบุช่าง (รอจัดสรร)</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="modal-schedule"
                className="block text-sm font-medium text-slate-700"
              >
                เวลานัดหมายเข้าซ่อม
              </label>
              <select
                id="modal-schedule"
                value={scheduledOffsetMin}
                onChange={(e) => setScheduledOffsetMin(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                <option value="30">ภายใน 30 นาที (ด่วน)</option>
                <option value="60">อีก 1 ชั่วโมงข้างหน้า</option>
                <option value="120">อีก 2 ชั่วโมงข้างหน้า</option>
                <option value="240">ช่วงบ่ายวันนี้ (+4 ชม.)</option>
              </select>
            </div>
          </div>

          <ImageUploaderField
            ticketCodeHint={nextTicketCode}
            value={imageUrl}
            onChange={setImageUrl}
          />

          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-5 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-60"
            >
              {isSaving && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              บันทึกใบแจ้งซ่อม
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
