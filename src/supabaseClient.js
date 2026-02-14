import { createClient } from '@supabase/supabase-js';

// Oya dunna URL eka
const supabaseUrl = 'https://vqauynvhyrxlkeaykxgm.supabase.co';

// Oya dunna aluth 'Publishable' key eka (Meka thama hari eka)
const supabaseKey = 'sb_publishable_TnC8w0aq8E7G_TJvDuDrqw_4iCRMMg5';

export const supabase = createClient(supabaseUrl, supabaseKey);