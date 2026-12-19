import {createClient, type SupabaseClient} from '@supabase/supabase-js';

const metaEnv = (import.meta as {env?: Record<string, string | undefined>}).env;
const supabaseUrl = (metaEnv?.VITE_SUPABASE_URL ?? '').trim();
const supabaseAnonKey = (metaEnv?.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const isSupabaseConfigured: boolean =
  supabaseUrl.length > 0 &&
  supabaseAnonKey.length > 0 &&
  /^https?:\/\//i.test(supabaseUrl);

let clientInstance: SupabaseClient | null = null;

/**
 * Returns the shared Supabase browser client using public URL + Anon Key ONLY.
 * Returns null gracefully when env vars have not been configured yet.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    return null;
  }
  if (!clientInstance) {
    clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'sapadidik-teacher-auth',
      },
    });
  }
  return clientInstance;
}
