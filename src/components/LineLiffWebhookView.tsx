import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Send,
  Smartphone,
  Webhook,
} from 'lucide-react';
import { BUSINESS_LABELS } from '../data/seedData';
import type {
  BusinessType,
  LineWebhookEvent,
  RepairTicket,
  Technician,
  TicketPriority,
  TicketStatusMeta,
} from '../types/fieldService';
import { findNearestTechnician } from '../utils/fieldLogic';
import { getStatusLabelTh } from '../services/repairDataService';
import { ImageUploaderField } from './ImageUploaderField';
import { ResilientImage } from './ResilientImage';

interface LineLiffWebhookViewProps {
  tickets: RepairTicket[];
  technicians: Technician[];
  statuses: TicketStatusMeta[];
  webhookEvents: LineWebhookEvent[];
  nextTicketCode: string;
  onSubmitLiffTicket: (payload: {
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
  }) => Promise<RepairTicket | null>;
}

const LOCATION_PRESETS: Array<{ label: string; lat: number; lng: number }> = [
  { label: 'คอนโด แอชตัน อโศก ห้อง 2104', lat: 13.7385, lng: 100.5608 },
  { label: 'หมู่บ้านกลางเมือง พระราม 9 ซอย 7', lat: 13.7521, lng: 100.5942 },
  { label: 'โรงงาน นิคมอุตสาหกรรมลาดกระบัง โซน C', lat: 13.7295, lng: 100.7852 },
];

export function LineLiffWebhookView({
  tickets,
  technicians,
  statuses,
  webhookEvents,
  nextTicketCode,
  onSubmitLiffTicket,
}: LineLiffWebhookViewProps) {
  const [businessType, setBusinessType] = useState<BusinessType>('condo');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [customerName, setCustomerName] = useState('คุณกมลชนก สุขสันต์');
  const [customerPhone, setCustomerPhone] = useState('085-332-1940');
  const [lineUserId, setLineUserId] = useState('Uline_liff_8821');
  const [locationLabel, setLocationLabel] = useState(LOCATION_PRESETS[0].label);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: LOCATION_PRESETS[0].lat,
    lng: LOCATION_PRESETS[0].lng,
  });
  const [priority, setPriority] = useState<TicketPriority>('high');
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [pipelineStep, setPipelineStep] = useState<string | null>(null);
  const [lastCreatedTicket, setLastCreatedTicket] = useState<RepairTicket | null>(
    tickets.find((t) => t.source_channel === 'line_liff') ?? tickets[0] ?? null
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !customerName.trim() || !locationLabel.trim()) {
      setFormError('กรุณากรอกหัวข้ออาการ ชื่อผู้แจ้ง และสถานที่ให้ครบถ้วน');
      return;
    }

    setFormError(null);
    setIsSending(true);

    try {
      setPipelineStep('1/3 รับข้อมูล Webhook จาก LINE LIFF...');
      const dispatch = findNearestTechnician(
        technicians,
        coords.lat,
        coords.lng,
        businessType
      );

      setPipelineStep('2/3 จับคู่ช่างภาคสนามที่ใกล้ที่สุดและบันทึก Supabase...');
      const created = await onSubmitLiffTicket({
        title: title.trim(),
        description: description.trim() || title.trim(),
        business_type: businessType,
        priority,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim() || '-',
        customer_line_id: lineUserId.trim() || 'Uline_guest',
        location_label: locationLabel.trim(),
        lat: coords.lat,
        lng: coords.lng,
        image_url: imageUrl,
        assignedTech: dispatch.technician,
        etaMinutes: dispatch.etaMinutes,
      });

      if (created) {
        setPipelineStep('3/3 ส่ง LINE Flex Message ยืนยันสถานะกลับหาผู้แจ้งเรียบร้อย');
        setLastCreatedTicket(created);
        setTitle('');
        setDescription('');
        setImageUrl(null);
      }
    } finally {
      setIsSending(false);
    }
  };

  const previewTicket = lastCreatedTicket ?? tickets[0] ?? null;
  const previewTech = previewTicket?.technician_id
    ? technicians.find((t) => t.id === previewTicket.technician_id)
    : null;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* คอลัมน์ซ้าย: ฟอร์มแจ้งซ่อม LINE LIFF ฝั่งลูกค้า */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                แบบฟอร์ม LINE LIFF แจ้งซ่อมสำหรับลูกค้า
              </h2>
              <p className="text-xs text-slate-500">
                ส่งข้อมูลผ่าน Webhook เพื่อจ่ายงานช่างและตอบกลับสถานะอัตโนมัติ
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {nextTicketCode}
          </span>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="liff-business"
                className="block text-sm font-medium text-slate-700"
              >
                ประเภทบริการ
              </label>
              <select
                id="liff-business"
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                <option value="condo">{BUSINESS_LABELS.condo}</option>
                <option value="appliance">{BUSINESS_LABELS.appliance}</option>
                <option value="factory">{BUSINESS_LABELS.factory}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="liff-priority"
                className="block text-sm font-medium text-slate-700"
              >
                ระดับความเร่งด่วน
              </label>
              <select
                id="liff-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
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
              htmlFor="liff-title"
              className="block text-sm font-medium text-slate-700"
            >
              อาการเสีย / เรื่องที่แจ้งซ่อม *
            </label>
            <input
              id="liff-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น น้ำรั่วใต้ซิงค์ล้างจาน / แอร์ไม่เย็นขึ้นโค้ด E5"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="liff-desc"
              className="block text-sm font-medium text-slate-700"
            >
              รายละเอียดเพิ่มเติม
            </label>
            <textarea
              id="liff-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ระบุรุ่นเครื่อง จุดที่พบปัญหา หรือช่วงเวลาที่สะดวกรับช่าง"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="liff-name"
                className="block text-sm font-medium text-slate-700"
              >
                ชื่อผู้แจ้ง *
              </label>
              <input
                id="liff-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="liff-phone"
                className="block text-sm font-medium text-slate-700"
              >
                เบอร์โทรศัพท์
              </label>
              <input
                id="liff-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="liff-userid"
                className="block text-sm font-medium text-slate-700"
              >
                LINE User ID
              </label>
              <input
                id="liff-userid"
                type="text"
                value={lineUserId}
                onChange={(e) => setLineUserId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="liff-location"
              className="block text-sm font-medium text-slate-700"
            >
              สถานที่หน้างาน & พิกัด GPS *
            </label>
            <input
              id="liff-location"
              type="text"
              required
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {LOCATION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setLocationLabel(preset.label);
                    setCoords({ lat: preset.lat, lng: preset.lng });
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
                >
                  ใช้พิกัด: {preset.label.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <ImageUploaderField
            ticketCodeHint={nextTicketCode}
            value={imageUrl}
            onChange={setImageUrl}
            label="แนบรูปภาพจุดที่ชำรุด (อัปโหลด & บีบอัดอัตโนมัติ)"
          />

          {formError && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {formError}
            </p>
          )}

          {pipelineStep && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{pipelineStep}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            ส่งแจ้งซ่อมผ่าน LINE LIFF & จ่ายงานช่างอัตโนมัติ
          </button>
        </form>
      </section>

      {/* คอลัมน์ขวา: ตัวอย่าง LINE Flex Reply + บันทึก Webhook */}
      <div className="space-y-6 xl:col-span-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3.5">
            <MessageSquare className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ตัวอย่างข้อความ LINE Flex Reply ที่ส่งกลับผู้แจ้งอัตโนมัติ
              </h2>
              <p className="text-xs text-slate-500">
                อัปเดตสถานะแบบเรียลไทม์ทุกครั้งที่ทีมช่างเปลี่ยนสถานะใบงาน
              </p>
            </div>
          </div>

          {previewTicket ? (
            <div className="mt-4 rounded-xl border border-slate-200 bg-[#849ebf]/20 p-4">
              <div className="mx-auto max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="bg-emerald-700 px-4 py-3 text-white">
                  <div className="text-[11px] opacity-90">
                    LINE Official Account · FixFlow Service
                  </div>
                  <div className="mt-0.5 flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold">
                      ใบงาน {previewTicket.ticket_code}
                    </span>
                    <span className="text-xs font-medium">
                      {getStatusLabelTh(previewTicket.status_code, statuses)}
                    </span>
                  </div>
                </div>

                {previewTicket.image_url && (
                  <ResilientImage
                    src={previewTicket.image_url}
                    alt={previewTicket.title}
                    className="h-32 w-full rounded-none border-x-0 border-t-0"
                  />
                )}

                <div className="space-y-2.5 p-4 text-xs">
                  <div className="font-semibold text-slate-900 text-sm">
                    {previewTicket.title}
                  </div>
                  <div className="space-y-1 text-slate-600">
                    <div>ผู้แจ้ง: {previewTicket.customer_name}</div>
                    <div>สถานที่: {previewTicket.location_label}</div>
                    <div>
                      ช่างผู้รับผิดชอบ:{' '}
                      <span className="font-medium text-slate-900">
                        {previewTech ? `${previewTech.name} (${previewTech.phone})` : 'กำลังจัดสรรช่าง'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-slate-500">
              ยังไม่มีรายการสำหรับแสดงตัวอย่าง LINE Flex Message
            </p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3.5">
            <div className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-sky-600" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">
                บันทึกการทำงาน Webhook & LINE API ({webhookEvents.length})
              </h3>
            </div>
          </div>

          <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {webhookEvents.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                ยังไม่มีประวัติ Webhook ในระบบ
              </p>
            ) : (
              webhookEvents.map((evt) => (
                <div
                  key={evt.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-sky-800">
                      {evt.event_type}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      {evt.line_user_id} · {evt.response_status}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700">{evt.payload_summary}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
