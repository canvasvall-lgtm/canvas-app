import emailjsSdk from '@emailjs/browser';
import { createClient } from '@supabase/supabase-js';

// Backend real: Supabase de la academia y envío de emails. Solo lo usan la web publicada y
// `npm run start:real`; la demo y los tests cargan memory.ts en su lugar (alias en vite.config.ts).

const SUPABASE_URL = 'https://olaqjyzlskgmzafahrhp.supabase.co';
// Clave publicable (va en la web por diseño): lo que protege los datos son las políticas RLS
const SUPABASE_KEY = 'sb_publishable_HHIUBJUIJZh12xGs4mBvww_yl92q3JR';
const EMAILJS_PUBLIC_KEY = 'u8MI4wxwkid6PEkAM';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});

emailjsSdk.init(EMAILJS_PUBLIC_KEY);
export const emailjs = emailjsSdk;
