import { createClient } from '@supabase/supabase-js'

console.log("SUPABASE.TS: Module execution start");

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

console.log("SUPABASE.TS: URL:", supabaseUrl ? "Found" : "MISSING");
console.log("SUPABASE.TS: Key:", supabaseAnonKey ? "Found" : "MISSING");

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('CRITICAL ERROR: Missing Supabase environment variables. Check .env.local');
}

// Fallback to avoid crash during module evaluation if variables are missing
export const supabase = (supabaseUrl && supabaseAnonKey) 
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null as any;

console.log("SUPABASE.TS: Client initialized:", supabase ? "Success" : "FAILED (null)");
