import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { playNotificationChime } from '../lib/constants';
import { fetchUserGroups } from '../services/groupService';
import { fetchNotifications } from '../services/messageService';
import { useAuth } from './AuthContext';
import type { GroupWithMeta, NotificationItem } from '../types';

interface GroupsContextValue {
  groups: GroupWithMeta[];
  notifications: NotificationItem[];
  unreadTotal: number;
  loadingGroups: boolean;
  reloadGroups: () => Promise<void>;
  setActiveGroupId: (groupId?: string) => void;
}

const GroupsContext = createContext<GroupsContextValue | null>(null);

export function GroupsProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, preferences } = useAuth();
  const [groups, setGroups] = useState<GroupWithMeta[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingGroups, setLoadingGroups] = useState<boolean>(true);

  const activeGroupIdRef = useRef<string | undefined>(undefined);
  const prefsRef = useRef(preferences);
  prefsRef.current = preferences;

  const setActiveGroupId = useCallback((groupId?: string) => {
    activeGroupIdRef.current = groupId;
  }, []);

  const reloadGroups = useCallback(async () => {
    if (!isSupabaseConfigured || !user || !profile) {
      setGroups([]);
      setNotifications([]);
      setLoadingGroups(false);
      return;
    }
    try {
      const [gList, nList] = await Promise.all([
        fetchUserGroups(user.id),
        fetchNotifications(user.id),
      ]);
      setGroups(gList);
      setNotifications(nList);
    } catch (err) {
      console.error('Failed to sync groups/notifications:', err);
    } finally {
      setLoadingGroups(false);
    }
  }, [user, profile]);

  useEffect(() => {
    reloadGroups();
  }, [reloadGroups]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user || !profile) return;
    const supabase = getSupabaseClient();
    const channelId = `user-sync:${user.id}:${Math.random().toString(36).slice(2, 10)}`;

    const channel = supabase
      .channel(channelId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'group_members',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          reloadGroups();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'groups',
        },
        () => {
          reloadGroups();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'groups',
        },
        () => {
          reloadGroups();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        async (payload) => {
          const inserted = payload.new as { group_id: string };
          await reloadGroups();

          if (inserted.group_id !== activeGroupIdRef.current || document.hidden) {
            if (prefsRef.current.soundEnabled) {
              playNotificationChime();
            }
            if (
              prefsRef.current.browserNotifications &&
              'Notification' in window &&
              Notification.permission === 'granted' &&
              document.hidden
            ) {
              try {
                new Notification('New ConnectX message', {
                  body: 'You received a new message in one of your groups.',
                });
              } catch {
                // Ignore browser notification restrictions
              }
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          reloadGroups();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, profile, reloadGroups]);

  const unreadTotal = notifications.filter((n) => !n.is_read).length;

  return (
    <GroupsContext.Provider
      value={{
        groups,
        notifications,
        unreadTotal,
        loadingGroups,
        reloadGroups,
        setActiveGroupId,
      }}
    >
      {children}
    </GroupsContext.Provider>
  );
}

export function useGroups() {
  const ctx = useContext(GroupsContext);
  if (!ctx) throw new Error('useGroups must be used inside GroupsProvider');
  return ctx;
}
