import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('https://') &&
    !supabaseUrl.includes('YOUR_SUPABASE') &&
    !supabaseAnonKey.includes('YOUR_SUPABASE')
);

let client: SupabaseClient | null = null;

if (isSupabaseConfigured) {
  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'connectx-auth-token',
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
}

export function getSupabaseClient(): SupabaseClient {
  if (!client) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.'
    );
  }
  return client;
}

export function mapSupabaseError(err: unknown, fallback = 'Something went wrong.'): string {
  if (!err) return fallback;
  const raw =
    typeof err === 'string'
      ? err
      : (err as { message?: string; details?: string }).message || fallback;

  if (raw.includes('INVALID_INVITE_CODE')) {
    return 'Invalid invitation code. Enter a 6-character alphanumeric code.';
  }
  if (raw.includes('GROUP_NOT_FOUND')) {
    return 'Group not found. Double-check the invitation code and try again.';
  }
  if (raw.includes('GROUP_UNAVAILABLE')) {
    return 'This group is currently unavailable.';
  }
  if (raw.includes('ALREADY_MEMBER')) {
    return 'You are already a member of this group.';
  }
  if (raw.includes('GROUP_FULL')) {
    return 'This group has reached its maximum member capacity.';
  }
  if (raw.includes('GROUP_CREATION_RATE_LIMIT')) {
    return 'You have created too many groups recently. Please wait before creating another.';
  }
  if (raw.includes('RATE_LIMIT_EXCEEDED')) {
    return 'You are sending messages too quickly. Please pause for a few seconds.';
  }
  if (raw.includes('INVALID_GROUP_NAME')) {
    return 'Group name must be between 3 and 40 characters.';
  }
  if (raw.includes('INVALID_GROUP_DESCRIPTION')) {
    return 'Group description must be 280 characters or fewer.';
  }
  if (raw.includes('INVALID_AVATAR_URL')) {
    return 'Avatar URL must use HTTPS or a built-in preset.';
  }
  if (raw.includes('profiles_username_lower_idx') || raw.includes('duplicate key')) {
    return 'That username is already taken. Please choose another.';
  }
  if (raw.includes('profiles_username_reserved')) {
    return 'This username is reserved. Please pick a different one.';
  }
  if (raw.includes('Anonymous sign-ins are disabled')) {
    return 'Anonymous authentication is disabled in your Supabase project. Enable it under Authentication -> Providers.';
  }
  if (raw.includes('FORBIDDEN')) {
    return 'Only group administrators can perform this action.';
  }
  return raw;
}
