import { createClient } from '@supabase/supabase-js';

const env = (import.meta as any).env || (typeof process !== 'undefined' ? process.env : {});
const supabaseUrl = env?.VITE_SUPABASE_URL || 'https://ubbzsyvsmlkzmuvwlyvr.supabase.co';
const supabasePublishableKey = env?.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_As1XRH5BvC3aACPfKywPnw_cPm0GCDj';

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
