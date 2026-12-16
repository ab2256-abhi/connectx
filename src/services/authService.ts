import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured, mapSupabaseError } from '../lib/supabase';
import { isSafeAvatarUrl, PRESET_AVATARS, validateUsernameFormat } from '../lib/constants';
import type { Profile } from '../types';

export async function ensureAnonymousSession(): Promise<{ session: Session; user: User }> {
  const supabase = getSupabaseClient();
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr) throw new Error(mapSupabaseError(sessionErr));

  if (sessionData.session?.user) {
    return { session: sessionData.session, user: sessionData.session.user };
  }

  const { data: anonData, error: anonErr } = await supabase.auth.signInAnonymously();
  if (anonErr || !anonData.session || !anonData.user) {
    throw new Error(mapSupabaseError(anonErr, 'Could not initialize anonymous session.'));
  }

  return { session: anonData.session, user: anonData.user };
}

export async function getCurrentSession(): Promise<Session | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = getSupabaseClient();
  const { data } = await supabase.auth.getSession();
  return data.session ?? null;
}

export async function fetchProfileByUserId(userId: string): Promise<Profile | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, avatar_url, last_seen, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(mapSupabaseError(error, 'Failed to load profile.'));
  }
  return data as Profile | null;
}

export async function checkUsernameAvailability(username: string): Promise<boolean> {
  const formatErr = validateUsernameFormat(username);
  if (formatErr) return false;
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('check_username_available', {
    p_username: username.trim(),
  });
  if (error) {
    throw new Error(mapSupabaseError(error, 'Could not verify username availability.'));
  }
  return Boolean(data);
}

export async function createOrUpdateProfile(
  userId: string,
  username: string,
  avatarUrl?: string | null
): Promise<Profile> {
  const cleanUsername = username.trim();
  const formatErr = validateUsernameFormat(cleanUsername);
  if (formatErr) {
    throw new Error(formatErr);
  }

  const chosenAvatar = avatarUrl ?? PRESET_AVATARS[0].url;
  if (!isSafeAvatarUrl(chosenAvatar)) {
    throw new Error('Avatar URL must use HTTPS or a built-in preset.');
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: userId,
        username: cleanUsername,
        avatar_url: chosenAvatar,
        last_seen: new Date().toISOString(),
      },
      { onConflict: 'id' }
    )
    .select('id, username, avatar_url, last_seen, created_at')
    .single();

  if (error) {
    throw new Error(mapSupabaseError(error, 'Could not save your profile.'));
  }

  return data as Profile;
}

export async function touchLastSeen(userId: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  const supabase = getSupabaseClient();
  await supabase
    .from('profiles')
    .update({ last_seen: new Date().toISOString() })
    .eq('id', userId);
}

export async function signOutSession(): Promise<void> {
  if (!isSupabaseConfigured) return;
  const supabase = getSupabaseClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(mapSupabaseError(error, 'Failed to sign out.'));
  }
}
