export const SUPABASE_SETUP_SQL = `-- ============================================================================
-- FixFlow FieldOps: ระบบแจ้งซ่อมและบริการหลังการขาย (Helpdesk & Field Service)
-- รันสคริปต์นี้ใน Supabase SQL Editor ทีเดียวจบ (Tables + Sample Data + RLS + Storage)
-- ============================================================================

-- 1. สร้างตาราง ticket_status (สถานะงานซ่อม)
CREATE TABLE IF NOT EXISTS public.ticket_status (
  code TEXT PRIMARY KEY,
  label_th TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  color_token TEXT NOT NULL DEFAULT 'slate',
  description TEXT
);

-- 2. สร้างตาราง technicians (ข้อมูลช่างภาคสนาม)
CREATE TABLE IF NOT EXISTS public.technicians (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  specialty TEXT NOT NULL,
  business_focus TEXT NOT NULL CHECK (business_focus IN ('condo', 'appliance', 'factory', 'all')),
  current_status TEXT NOT NULL DEFAULT 'available' CHECK (current_status IN ('available', 'en_route', 'working', 'off_duty')),
  current_lat DOUBLE PRECISION NOT NULL,
  current_lng DOUBLE PRECISION NOT NULL,
  avatar_url TEXT,
  line_user_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. สร้างตาราง tickets (ใบแจ้งซ่อมและตารางนัดหมาย)
CREATE TABLE IF NOT EXISTS public.tickets (
  id TEXT PRIMARY KEY,
  ticket_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  business_type TEXT NOT NULL CHECK (business_type IN ('condo', 'appliance', 'factory')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  status_code TEXT NOT NULL DEFAULT 'pending' REFERENCES public.ticket_status(code) ON UPDATE CASCADE,
  technician_id TEXT REFERENCES public.technicians(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_line_id TEXT,
  location_label TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 hours'),
  image_url TEXT,
  source_channel TEXT NOT NULL DEFAULT 'web' CHECK (source_channel IN ('web', 'line_liff', 'call_center')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. สร้างตาราง appointment_notifications (คิวแจ้งเตือนนัดหมายเข้าแอปช่าง & LINE ลูกค้า)
CREATE TABLE IF NOT EXISTS public.appointment_notifications (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  target_audience TEXT NOT NULL CHECK (target_audience IN ('technician_app', 'customer_line', 'both')),
  channel TEXT NOT NULL CHECK (channel IN ('push_app', 'line_push', 'both')),
  message TEXT NOT NULL,
  scheduled_for TIMESTAMPTZ NOT NULL,
  sent_at TIMESTAMPTZ,
  delivery_status TEXT NOT NULL DEFAULT 'queued' CHECK (delivery_status IN ('queued', 'sent', 'failed'))
);

-- 5. สร้างตาราง line_webhook_events (บันทึก Webhook & LINE Flex Message อัตโนมัติ)
CREATE TABLE IF NOT EXISTS public.line_webhook_events (
  id TEXT PRIMARY KEY,
  ticket_id TEXT REFERENCES public.tickets(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  line_user_id TEXT NOT NULL,
  payload_summary TEXT NOT NULL,
  response_status TEXT NOT NULL DEFAULT 'delivered',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. เปิด Enable RLS ทุกตาราง และสร้าง Policy แยก 4 ตัว (SELECT, INSERT, UPDATE, DELETE)
--    ใช้เงื่อนไข USING (true) และ WITH CHECK (true) เพื่อทดสอบได้ทันทีโดยไม่ติด Permission
-- ============================================================================

-- Table: ticket_status
ALTER TABLE public.ticket_status ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ticket_status_select_policy" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_insert_policy" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_update_policy" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_delete_policy" ON public.ticket_status;

CREATE POLICY "ticket_status_select_policy" ON public.ticket_status FOR SELECT USING (true);
CREATE POLICY "ticket_status_insert_policy" ON public.ticket_status FOR INSERT WITH CHECK (true);
CREATE POLICY "ticket_status_update_policy" ON public.ticket_status FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "ticket_status_delete_policy" ON public.ticket_status FOR DELETE USING (true);

-- Table: technicians
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "technicians_select_policy" ON public.technicians;
DROP POLICY IF EXISTS "technicians_insert_policy" ON public.technicians;
DROP POLICY IF EXISTS "technicians_update_policy" ON public.technicians;
DROP POLICY IF EXISTS "technicians_delete_policy" ON public.technicians;

CREATE POLICY "technicians_select_policy" ON public.technicians FOR SELECT USING (true);
CREATE POLICY "technicians_insert_policy" ON public.technicians FOR INSERT WITH CHECK (true);
CREATE POLICY "technicians_update_policy" ON public.technicians FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "technicians_delete_policy" ON public.technicians FOR DELETE USING (true);

-- Table: tickets
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tickets_select_policy" ON public.tickets;
DROP POLICY IF EXISTS "tickets_insert_policy" ON public.tickets;
DROP POLICY IF EXISTS "tickets_update_policy" ON public.tickets;
DROP POLICY IF EXISTS "tickets_delete_policy" ON public.tickets;

CREATE POLICY "tickets_select_policy" ON public.tickets FOR SELECT USING (true);
CREATE POLICY "tickets_insert_policy" ON public.tickets FOR INSERT WITH CHECK (true);
CREATE POLICY "tickets_update_policy" ON public.tickets FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "tickets_delete_policy" ON public.tickets FOR DELETE USING (true);

-- Table: appointment_notifications
ALTER TABLE public.appointment_notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "appointment_notifications_select_policy" ON public.appointment_notifications;
DROP POLICY IF EXISTS "appointment_notifications_insert_policy" ON public.appointment_notifications;
DROP POLICY IF EXISTS "appointment_notifications_update_policy" ON public.appointment_notifications;
DROP POLICY IF EXISTS "appointment_notifications_delete_policy" ON public.appointment_notifications;

CREATE POLICY "appointment_notifications_select_policy" ON public.appointment_notifications FOR SELECT USING (true);
CREATE POLICY "appointment_notifications_insert_policy" ON public.appointment_notifications FOR INSERT WITH CHECK (true);
CREATE POLICY "appointment_notifications_update_policy" ON public.appointment_notifications FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "appointment_notifications_delete_policy" ON public.appointment_notifications FOR DELETE USING (true);

-- Table: line_webhook_events
ALTER TABLE public.line_webhook_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "line_webhook_events_select_policy" ON public.line_webhook_events;
DROP POLICY IF EXISTS "line_webhook_events_insert_policy" ON public.line_webhook_events;
DROP POLICY IF EXISTS "line_webhook_events_update_policy" ON public.line_webhook_events;
DROP POLICY IF EXISTS "line_webhook_events_delete_policy" ON public.line_webhook_events;

CREATE POLICY "line_webhook_events_select_policy" ON public.line_webhook_events FOR SELECT USING (true);
CREATE POLICY "line_webhook_events_insert_policy" ON public.line_webhook_events FOR INSERT WITH CHECK (true);
CREATE POLICY "line_webhook_events_update_policy" ON public.line_webhook_events FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "line_webhook_events_delete_policy" ON public.line_webhook_events FOR DELETE USING (true);

-- ============================================================================
-- 7. สร้าง Storage Bucket ('repair-images') + เปิด Public Access + Policies
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'repair-images',
  'repair-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DROP POLICY IF EXISTS "Public Read Access repair-images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload repair-images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Update repair-images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Delete repair-images" ON storage.objects;

-- เปิด Public Access สำหรับการดูรูปภาพ
CREATE POLICY "Public Read Access repair-images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'repair-images');

-- อนุญาตให้ผู้ใช้ที่ Authenticated อัปโหลด แก้ไข และลบไฟล์ใน Bucket ได้
CREATE POLICY "Authenticated Upload repair-images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'repair-images');

CREATE POLICY "Authenticated Update repair-images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'repair-images')
  WITH CHECK (bucket_id = 'repair-images');

CREATE POLICY "Authenticated Delete repair-images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'repair-images');

-- (ตัวเลือกเสริมสำหรับทดสอบหน้าเว็บโดยยังไม่ล็อกอิน: หากต้องการให้ anon อัปโหลดได้ด้วย ให้เอาคอมเมนต์ออก)
-- CREATE POLICY "Anon Test Upload repair-images"
--   ON storage.objects FOR INSERT
--   TO anon
--   WITH CHECK (bucket_id = 'repair-images');

-- ============================================================================
-- 8. ข้อมูลตัวอย่างเริ่มต้น (Sample Data ครบทั้ง 3 กลุ่มธุรกิจ)
-- ============================================================================
INSERT INTO public.ticket_status (code, label_th, sort_order, color_token, description) VALUES
  ('pending', 'รอรับเรื่อง', 1, 'amber', 'ระบบได้รับแจ้งซ่อมแล้ว รอมอบหมายช่าง'),
  ('assigned', 'มอบหมายช่างแล้ว', 2, 'blue', 'ส่งงานเข้าแอปช่างภาคสนามเรียบร้อย'),
  ('en_route', 'กำลังเดินทาง', 3, 'indigo', 'ช่างกำลังนำทาง GPS ไปยังจุดนัดหมาย'),
  ('in_progress', 'กำลังซ่อมบำรุง', 4, 'orange', 'ช่างเช็คอินถึงหน้างานและกำลังแก้ไข'),
  ('completed', 'ซ่อมเสร็จสิ้น', 5, 'emerald', 'ปิดงานและส่งสรุปกลับ LINE ลูกค้าแล้ว')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.technicians (id, name, phone, specialty, business_focus, current_status, current_lat, current_lng, line_user_id) VALUES
  ('tech-01', 'สมชาย วัฒนากูล', '081-442-8910', 'ระบบปรับอากาศ & สุขาภิบาลอาคารชุด', 'condo', 'en_route', 13.7367, 100.5605, 'U8901tech01'),
  ('tech-02', 'พิมพ์ชนก ศรีสุวรรณ', '089-773-2241', 'เครื่องใช้ไฟฟ้า Inverter & บอร์ดควบคุม', 'appliance', 'working', 13.7563, 100.5318, 'U8902tech02'),
  ('tech-03', 'กิตติพงษ์ แสงทอง', '086-519-4032', 'ปั๊มน้ำอุตสาหกรรม & ตู้คอนโทรลโรงงาน', 'factory', 'available', 13.6682, 100.6085, 'U8903tech03'),
  ('tech-04', 'ธนากร รัตนชัย', '092-318-7765', 'ระบบไฟฟ้าอาคาร & กล้องวงจรปิด', 'condo', 'available', 13.7245, 100.5832, 'U8904tech04')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.tickets (id, ticket_code, title, description, business_type, priority, status_code, technician_id, customer_name, customer_phone, customer_line_id, location_label, lat, lng, scheduled_at, source_channel) VALUES
  ('tkt-101', 'FX-2601', 'แอร์ห้องนอนใหญ่มีน้ำหยดจากคอยล์เย็น', 'พบหยดน้ำซึมบริเวณบานสวิงหลังเปิดใช้งาน 3 ชั่วโมง ต้องการล้างท่อน้ำทิ้งและเช็คฉนวน', 'condo', 'high', 'en_route', 'tech-01', 'คุณนภัสวรรณ ใจดี', '084-221-9034', 'Uline_condo_01', 'ลุมพินี สวีท สุขุมวิท 24 ห้อง 1408', 13.7279, 100.5675, NOW() + INTERVAL '45 minutes', 'line_liff'),
  ('tkt-102', 'FX-2602', 'เครื่องซักผ้าฝาหน้าขึ้นโค้ด E47 ไม่ระบายน้ำ', 'เครื่องหยุดทำงานกลางรอบปั่นหมาด หน้าจอขึ้นรหัส E47 ตรวจสอบปั๊มเดรนน้ำทิ้ง', 'appliance', 'normal', 'in_progress', 'tech-02', 'คุณเอกราช พงศ์พิทักษ์', '087-904-1122', 'Uline_app_02', 'หมู่บ้านกลางเมือง ลาดพร้าว 71 ซอย 4', 13.8021, 100.6088, NOW() - INTERVAL '20 minutes', 'line_liff'),
  ('tkt-103', 'FX-2603', 'ปั๊มหอยโข่งไลน์ผลิต WP-01 แรงดันตก', 'เกจวัดแรงดันไลน์หล่อเย็นลดลงเหลือ 2.1 bar จากปกติ 4.5 bar มีเสียงสั่นที่แบริ่ง', 'factory', 'urgent', 'assigned', 'tech-03', 'บจก. สยามพรีซิชั่น พาร์ท', '02-745-8890', 'Uline_fac_03', 'นิคมอุตสาหกรรมบางปู โซน 2 อาคาร B', 13.5418, 100.6425, NOW() + INTERVAL '90 minutes', 'web'),
  ('tkt-104', 'FX-2604', 'ไฟทางเดินโถงลิฟต์ชั้น 12 กระพริบและดับบางจุด', 'โคมดาวน์ไลท์ LED หน้าโถงลิฟต์ฝั่งทิศเหนือกระพริบ 3 ดวง ขอเปลี่ยนไดรเวอร์', 'condo', 'low', 'pending', NULL, 'นิติบุคคล อาคารเดอะเครสต์', '02-661-3400', 'Uline_condo_04', 'เดอะเครสต์ พหลโยธิน 11 ชั้น 12', 13.7845, 100.5462, NOW() + INTERVAL '4 hours', 'line_liff'),
  ('tkt-105', 'FX-2605', 'ตู้เย็น Side-by-Side ช่องแช่แข็งไม่เย็น', 'คอมเพรสเซอร์ทำงานต่อเนื่องแต่ลมเย็นไม่ออกช่องฟรีซ คาดว่าพัดลมคอยล์เย็นติดขัด', 'appliance', 'normal', 'completed', 'tech-02', 'คุณสิริพร กาญจนา', '095-412-6680', 'Uline_app_05', 'คอนโดริทึ่ม รัชดา ห้อง 809', 13.7912, 100.5745, NOW() - INTERVAL '3 hours', 'call_center')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.appointment_notifications (id, ticket_id, target_audience, channel, message, scheduled_for, sent_at, delivery_status) VALUES
  ('notif-01', 'tkt-101', 'both', 'both', 'แจ้งเตือนนัดหมาย FX-2601: ช่างสมชายกำลังเดินทางถึงสุขุมวิท 24 ในอีก ~14 นาที', NOW() + INTERVAL '15 minutes', NOW() - INTERVAL '5 minutes', 'sent'),
  ('notif-02', 'tkt-103', 'both', 'both', 'แจ้งเตือนนัดหมาย FX-2603: เข้าตรวจเช็คปั๊ม WP-01 นิคมบางปู เวลา 14:30 น.', NOW() + INTERVAL '60 minutes', NULL, 'queued')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.line_webhook_events (id, ticket_id, event_type, line_user_id, payload_summary, response_status) VALUES
  ('evt-01', 'tkt-101', 'LIFF_TICKET_CREATED', 'Uline_condo_01', 'รับข้อมูลแจ้งซ่อมแอร์น้ำหยดผ่าน LINE LIFF และจ่ายงานให้ช่างสมชายอัตโนมัติ', 'delivered'),
  ('evt-02', 'tkt-101', 'STATUS_PUSH_UPDATE', 'Uline_condo_01', 'อัปเดตสถานะ "กำลังเดินทาง" พร้อมส่ง Flex Card พิกัดช่างกลับเข้า LINE ลูกค้า', 'delivered'),
  ('evt-03', 'tkt-102', 'STATUS_PUSH_UPDATE', 'Uline_app_02', 'อัปเดตสถานะ "กำลังซ่อมบำรุง" เครื่องซักผ้า E47 กลับเข้า LINE ลูกค้า', 'delivered')
ON CONFLICT (id) DO NOTHING;
`;
