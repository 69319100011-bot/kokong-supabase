import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';

// ห้ามใช้ชื่อตัวแปร supabase เด็ดขาด เพื่อป้องกันการซ้ำกับชื่อ Library หลักของ Supabase
export const supabaseClient: SupabaseClient = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  }
);

export const STORAGE_BUCKET_NAME = 'repair-images';
export const SUPABASE_CONFIG_INFO = {
  url: SUPABASE_URL,
  anonKeyMasked: `${SUPABASE_ANON_KEY.slice(0, 18)}...${SUPABASE_ANON_KEY.slice(-6)}`,
};
