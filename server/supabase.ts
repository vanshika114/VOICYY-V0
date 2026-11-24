import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

if (typeof window !== 'undefined') {
  throw new Error('The Supabase client is server-only.');
}

function getRequiredEnvironmentVariable(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be configured on the server.`);
  }
  return value;
}

const supabaseUrl = getRequiredEnvironmentVariable('SUPABASE_URL');
const supabaseSecretKey = getRequiredEnvironmentVariable('SUPABASE_SECRET_KEY');

export const supabase = createClient(supabaseUrl, supabaseSecretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

export async function verifySupabaseConnection(): Promise<void> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(new URL('/auth/v1/health', supabaseUrl), {
      method: 'GET',
      headers: { apikey: supabaseSecretKey },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Supabase connectivity check failed with HTTP ${response.status}.`);
    }
  } finally {
    clearTimeout(timeout);
  }
}
