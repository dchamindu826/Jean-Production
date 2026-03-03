import { createClient } from '@supabase/supabase-js';

// Oya dunna URL eka
const supabaseUrl = 'https://bkbhbugggfxqxfhqeavw.supabase.co';

// Oya dunna aluth 'Publishable' key eka (Meka thama hari eka)
const supabaseKey = 'sb_publishable_hYf0cVwfs7vhCRGm1249aQ_xU3eEzcN';

export const supabase = createClient(supabaseUrl, supabaseKey);