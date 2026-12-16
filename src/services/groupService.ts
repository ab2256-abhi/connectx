import { getSupabaseClient, mapSupabaseError } from '../lib/supabase';
import { isSafeAvatarUrl, validateGroupName } from '../lib/constants';
import type { Group, GroupMember, GroupRole, GroupWithMeta } from '../types';

export interface CreateGroupResult {
  id: string;
  name: string;
  description: string;
  avatar_url: string | null;
  invite_code: string;
  created_at: string;
}

export interface JoinGroupResult {
  id: string;
  name: string;
  description: string;
  avatar_url: string | null;
}

export async function fetchUserGroups(userId: string): Promise<GroupWithMeta[]> {
  const supabase = getSupabaseClient();

  const { data: memberships, error: memErr } = await supabase
    .from('group_members')
    .select(
      `
      role,
      joined_at,
      group:groups (
        id,
        name,
        description,
        avatar_url,
        owner_id,
        max_members,
        allow_member_invite,
        is_active,
        created_at,
        updated_at
      )
    `
    )
    .eq('user_id', userId);

  if (memErr) {
    throw new Error(mapSupabaseError(memErr, 'Failed to load groups.'));
  }

  const rawGroups = (memberships ?? [])
    .map((m) => {
      const grp = Array.isArray(m.group) ? m.group[0] : m.group;
      return grp ? { ...(grp as Group), role: m.role as GroupRole } : null;
    })
    .filter((g): g is Group & { role: GroupRole } => Boolean(g));

  if (rawGroups.length === 0) return [];

  const groupIds = rawGroups.map((g) => g.id);

  // Parallel enrichment: member counts, invite codes (RLS-scoped), unread notifications, recent messages
  const [membersRes, inviteCodesRes, unreadRes, recentMsgsRes] = await Promise.all([
    supabase.from('group_members').select('group_id').in('group_id', groupIds),
    supabase.from('group_invite_codes').select('group_id, code').in('group_id', groupIds),
    supabase
      .from('notifications')
      .select('group_id')
      .eq('user_id', userId)
      .eq('is_read', false)
      .in('group_id', groupIds),
    supabase
      .from('messages')
      .select('id, group_id, content, created_at, sender:profiles!messages_sender_id_fkey(username)')
      .in('group_id', groupIds)
      .order('created_at', { ascending: false })
      .limit(Math.min(groupIds.length * 4, 80)),
  ]);

  const memberCountMap = new Map<string, number>();
  for (const row of membersRes.data ?? []) {
    memberCountMap.set(row.group_id, (memberCountMap.get(row.group_id) ?? 0) + 1);
  }

  const inviteCodeMap = new Map<string, string>();
  for (const row of inviteCodesRes.data ?? []) {
    inviteCodeMap.set(row.group_id, row.code);
  }

  const unreadMap = new Map<string, number>();
  for (const row of unreadRes.data ?? []) {
    unreadMap.set(row.group_id, (unreadMap.get(row.group_id) ?? 0) + 1);
  }

  const lastMessageMap = new Map<
    string,
    { id: string; content: string; created_at: string; sender_username: string }
  >();
  for (const row of recentMsgsRes.data ?? []) {
    if (!lastMessageMap.has(row.group_id)) {
      const senderObj = Array.isArray(row.sender) ? row.sender[0] : row.sender;
      lastMessageMap.set(row.group_id, {
        id: row.id,
        content: row.content,
        created_at: row.created_at,
        sender_username: (senderObj as { username?: string } | null)?.username || 'Member',
      });
    }
  }

  return rawGroups
    .map((g) => ({
      ...g,
      member_count: memberCountMap.get(g.id) ?? 1,
      invite_code: inviteCodeMap.get(g.id) ?? null,
      unread_count: unreadMap.get(g.id) ?? 0,
      last_message: lastMessageMap.get(g.id) ?? null,
    }))
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
}

export async function fetchGroupDetail(groupId: string, userId: string): Promise<GroupWithMeta | null> {
  const supabase = getSupabaseClient();

  const { data: membership, error: memErr } = await supabase
    .from('group_members')
    .select(
      `
      role,
      group:groups (
        id,
        name,
        description,
        avatar_url,
        owner_id,
        max_members,
        allow_member_invite,
        is_active,
        created_at,
        updated_at
      )
    `
    )
    .eq('group_id', groupId)
    .eq('user_id', userId)
    .maybeSingle();

  if (memErr) {
    throw new Error(mapSupabaseError(memErr, 'Failed to load group.'));
  }
  if (!membership?.group) return null;

  const grp = (Array.isArray(membership.group) ? membership.group[0] : membership.group) as Group;

  const [countRes, codeRes, unreadRes] = await Promise.all([
    supabase
      .from('group_members')
      .select('id', { count: 'exact', head: true })
      .eq('group_id', groupId),
    supabase.from('group_invite_codes').select('code').eq('group_id', groupId).maybeSingle(),
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('group_id', groupId)
      .eq('user_id', userId)
      .eq('is_read', false),
  ]);

  return {
    ...grp,
    role: membership.role as GroupRole,
    member_count: countRes.count ?? 1,
    invite_code: codeRes.data?.code ?? null,
    unread_count: unreadRes.count ?? 0,
    last_message: null,
  };
}

export async function fetchGroupMembers(groupId: string): Promise<GroupMember[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('group_members')
    .select(
      `
      id,
      group_id,
      user_id,
      role,
      joined_at,
      profile:profiles (
        id,
        username,
        avatar_url,
        last_seen,
        created_at
      )
    `
    )
    .eq('group_id', groupId)
    .order('role', { ascending: true })
    .order('joined_at', { ascending: true });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Failed to fetch group members.'));
  }

  return (data ?? [])
    .map((row) => {
      const profile = Array.isArray(row.profile) ? row.profile[0] : row.profile;
      if (!profile) return null;
      return {
        id: row.id,
        group_id: row.group_id,
        user_id: row.user_id,
        role: row.role as GroupRole,
        joined_at: row.joined_at,
        profile,
      } as GroupMember;
    })
    .filter((m): m is GroupMember => Boolean(m));
}

export async function createGroup(params: {
  name: string;
  description: string;
  avatarUrl?: string | null;
}): Promise<CreateGroupResult> {
  const nameErr = validateGroupName(params.name);
  if (nameErr) throw new Error(nameErr);

  if (params.description.trim().length > 280) {
    throw new Error('Description must be 280 characters or fewer.');
  }

  if (params.avatarUrl && !isSafeAvatarUrl(params.avatarUrl)) {
    throw new Error('Avatar URL must use HTTPS or a built-in preset.');
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('create_group', {
    p_name: params.name.trim(),
    p_description: params.description.trim(),
    p_avatar_url: params.avatarUrl || null,
  });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Could not create group.'));
  }

  return data as CreateGroupResult;
}

export async function joinGroupByCode(code: string): Promise<JoinGroupResult> {
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(clean)) {
    throw new Error('Invalid invitation code. Enter a 6-character alphanumeric code.');
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('join_group_by_code', {
    p_code: clean,
  });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Could not join group.'));
  }

  return data as JoinGroupResult;
}

export async function regenerateGroupInviteCode(groupId: string): Promise<string> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('regenerate_invite_code', {
    p_group_id: groupId,
  });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Could not regenerate invitation code.'));
  }

  return data as string;
}

export async function updateGroupSettings(params: {
  groupId: string;
  name: string;
  description: string;
  avatarUrl: string | null;
  allowMemberInvite: boolean;
}): Promise<void> {
  const nameErr = validateGroupName(params.name);
  if (nameErr) throw new Error(nameErr);

  if (params.avatarUrl && !isSafeAvatarUrl(params.avatarUrl)) {
    throw new Error('Avatar URL must use HTTPS or a built-in preset.');
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('update_group_settings', {
    p_group_id: params.groupId,
    p_name: params.name.trim(),
    p_description: params.description.trim(),
    p_avatar_url: params.avatarUrl || null,
    p_allow_member_invite: params.allowMemberInvite,
  });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Could not update group settings.'));
  }
}

export async function removeGroupMember(groupId: string, targetUserId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('remove_group_member', {
    p_group_id: groupId,
    p_target_user_id: targetUserId,
  });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Could not remove member.'));
  }
}

export async function leaveGroup(groupId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('leave_group', {
    p_group_id: groupId,
  });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Could not leave group.'));
  }
}

export async function deleteGroup(groupId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('delete_group', {
    p_group_id: groupId,
  });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Could not delete group.'));
  }
}
