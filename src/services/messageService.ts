import { getSupabaseClient, mapSupabaseError } from '../lib/supabase';
import { MAX_MESSAGE_LENGTH } from '../lib/constants';
import type { Message, MessageSearchResult, NotificationItem } from '../types';

const PAGE_SIZE = 35;

export async function fetchGroupMessages(
  groupId: string,
  beforeIso?: string
): Promise<{ messages: Message[]; hasMore: boolean }> {
  const supabase = getSupabaseClient();
  let query = supabase
    .from('messages')
    .select(
      `
      id,
      group_id,
      sender_id,
      content,
      created_at,
      edited_at,
      sender:profiles!messages_sender_id_fkey (
        id,
        username,
        avatar_url
      )
    `
    )
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .limit(PAGE_SIZE + 1);

  if (beforeIso) {
    query = query.lt('created_at', beforeIso);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(mapSupabaseError(error, 'Failed to load messages.'));
  }

  const rows = data ?? [];
  const hasMore = rows.length > PAGE_SIZE;
  const sliced = rows.slice(0, PAGE_SIZE).reverse();

  const messages: Message[] = sliced.map((row) => {
    const sender = Array.isArray(row.sender) ? row.sender[0] : row.sender;
    return {
      id: row.id,
      group_id: row.group_id,
      sender_id: row.sender_id,
      content: row.content,
      created_at: row.created_at,
      edited_at: row.edited_at,
      sender: sender || undefined,
      status: 'sent',
    };
  });

  return { messages, hasMore };
}

export async function sendGroupMessage(params: {
  groupId: string;
  senderId: string;
  content: string;
}): Promise<Message> {
  const trimmed = params.content.trim();
  if (!trimmed) {
    throw new Error('Message cannot be empty.');
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error(`Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`);
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('messages')
    .insert({
      group_id: params.groupId,
      sender_id: params.senderId,
      content: trimmed,
    })
    .select(
      `
      id,
      group_id,
      sender_id,
      content,
      created_at,
      edited_at,
      sender:profiles!messages_sender_id_fkey (
        id,
        username,
        avatar_url
      )
    `
    )
    .single();

  if (error) {
    throw new Error(mapSupabaseError(error, 'Failed to send message.'));
  }

  const sender = Array.isArray(data.sender) ? data.sender[0] : data.sender;
  return {
    id: data.id,
    group_id: data.group_id,
    sender_id: data.sender_id,
    content: data.content,
    created_at: data.created_at,
    edited_at: data.edited_at,
    sender: sender || undefined,
    status: 'sent',
  };
}

export async function searchMessages(query: string): Promise<MessageSearchResult[]> {
  const clean = query.trim();
  if (!clean) return [];

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('search_my_messages', {
    p_query: clean,
    p_limit: 25,
  });

  if (error) {
    throw new Error(mapSupabaseError(error, 'Failed to search messages.'));
  }

  return (data ?? []) as MessageSearchResult[];
}

export async function fetchNotifications(userId: string): Promise<NotificationItem[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('notifications')
    .select(
      `
      id,
      user_id,
      group_id,
      message_id,
      is_read,
      created_at,
      group:groups ( name ),
      message:messages (
        content,
        sender:profiles!messages_sender_id_fkey ( username )
      )
    `
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) {
    throw new Error(mapSupabaseError(error, 'Failed to fetch notifications.'));
  }

  return (data ?? []).map((row) => {
    const grp = Array.isArray(row.group) ? row.group[0] : row.group;
    const msg = Array.isArray(row.message) ? row.message[0] : row.message;
    const sender = msg ? (Array.isArray(msg.sender) ? msg.sender[0] : msg.sender) : null;
    return {
      id: row.id,
      user_id: row.user_id,
      group_id: row.group_id,
      message_id: row.message_id,
      is_read: row.is_read,
      created_at: row.created_at,
      group_name: (grp as { name?: string } | null)?.name,
      message_content: (msg as { content?: string } | null)?.content,
      sender_username: (sender as { username?: string } | null)?.username,
    };
  });
}

export async function markGroupNotificationsRead(userId: string, groupId: string): Promise<void> {
  const supabase = getSupabaseClient();
  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('group_id', groupId)
    .eq('is_read', false);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    throw new Error(mapSupabaseError(error, 'Could not mark notifications as read.'));
  }
}
