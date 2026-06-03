const { createClient } = require('@supabase/supabase-js');

const MASTER_BOT_TOKEN = process.env.MASTER_BOT_TOKEN || '';
const SUPABASE_URL     = process.env.SUPABASE_URL     || '';
const SUPABASE_KEY     = process.env.SUPABASE_KEY     || '';

if (!MASTER_BOT_TOKEN) console.warn('[!] MASTER_BOT_TOKEN belum diset di .env');
if (!SUPABASE_URL || !SUPABASE_KEY) console.warn('[!] Supabase belum dikonfigurasi di .env');

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

module.exports = { MASTER_BOT_TOKEN, supabase };
