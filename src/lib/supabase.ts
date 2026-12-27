import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const validUrl = url?.startsWith('https://');
const validKey = key && key.length > 20;

export const supabaseConfigured = Boolean(validUrl && validKey);

// Always create a client so imports don't fail — reupdaquests simply won't work until
// real credentials are provided.
export const supabase = createClient(
  validUrl ? url! : 'https://placeholder.supabase.co',
  validKey ? key! : 'placeholder-anon-key-placeholder-anon-key',
);
