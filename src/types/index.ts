export interface Profile {
  id: string;
  username: string;
  avatar_url: string | null;
  last_seen: string;
  created_at: string;
}

export type GroupRole = 'admin' | 'member';

export interface Group {
  id: string;
  name: string;
  description: string;
  avatar_url: string | null;
  owner_id: string;
  max_members: number;
  allow_member_invite: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface GroupWithMeta extends Group {
  role: GroupRole;
  member_count: number;
  invite_code: string | null;
  unread_count: number;
  last_message?: {
    id: string;
    content: string;
    created_at: string;
    sender_username: string;
  } | null;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: GroupRole;
  joined_at: string;
  profile: Profile;
}

export type MessageDeliveryStatus = 'sending' | 'sent' | 'failed';

export interface Message {
  id: string;
  group_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  edited_at: string | null;
  sender?: Pick<Profile, 'id' | 'username' | 'avatar_url'>;
  status?: MessageDeliveryStatus;
  localId?: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  group_id: string;
  message_id: string;
  is_read: boolean;
  created_at: string;
  group_name?: string;
  message_content?: string;
  sender_username?: string;
}

export interface MessageSearchResult {
  id: string;
  group_id: string;
  group_name: string;
  sender_id: string;
  sender_username: string;
  content: string;
  created_at: string;
}

export interface PresenceUser {
  user_id: string;
  username: string;
  avatar_url: string | null;
  online_at: string;
}

export interface TypingUser {
  user_id: string;
  username: string;
  updated_at: number;
}

export interface UserPreferences {
  browserNotifications: boolean;
  soundEnabled: boolean;
  compactMessages: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
