import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import type { PresenceUser, Profile, TypingUser } from '../types';

export function useGroupPresence(groupId: string | undefined, profile: Profile | null) {
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([]);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const stopTypingTimerRef = useRef<number | null>(null);
  const lastTypingEmitRef = useRef<number>(0);

  // Expire stale typing indicators automatically after 3.5s
  useEffect(() => {
    const interval = window.setInterval(() => {
      const cutoff = Date.now() - 3500;
      setTypingUsers((prev) => {
        const filtered = prev.filter((u) => u.updated_at > cutoff);
        return filtered.length === prev.length ? prev : filtered;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !groupId || !profile) {
      setOnlineUsers([]);
      setTypingUsers([]);
      return;
    }

    const supabase = getSupabaseClient();
    const topic = `group-presence:${groupId}`;
    const existing = supabase
      .getChannels()
      .find((ch) => ch.topic === `realtime:${topic}`);
    if (existing) {
      supabase.removeChannel(existing);
    }

    const channel = supabase.channel(topic, {
      config: {
        presence: { key: profile.id },
      },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState<PresenceUser>();
        const users: PresenceUser[] = [];
        for (const entries of Object.values(state)) {
          if (entries.length > 0) {
            users.push(entries[0]);
          }
        }
        setOnlineUsers(users);
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const data = payload as { user_id: string; username: string; is_typing: boolean };
        if (!data || data.user_id === profile.id) return;

        setTypingUsers((prev) => {
          if (!data.is_typing) {
            return prev.filter((u) => u.user_id !== data.user_id);
          }
          const without = prev.filter((u) => u.user_id !== data.user_id);
          return [
            ...without,
            { user_id: data.user_id, username: data.username, updated_at: Date.now() },
          ];
        });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: profile.id,
            username: profile.username,
            avatar_url: profile.avatar_url,
            online_at: new Date().toISOString(),
          });
        }
      });

    channelRef.current = channel;

    return () => {
      if (stopTypingTimerRef.current) {
        window.clearTimeout(stopTypingTimerRef.current);
      }
      channel.untrack().catch(() => undefined);
      supabase.removeChannel(channel);
      channelRef.current = null;
      setOnlineUsers([]);
      setTypingUsers([]);
    };
  }, [groupId, profile?.id, profile?.username, profile?.avatar_url]);

  const sendTypingSignal = useCallback(
    (isTyping: boolean) => {
      const channel = channelRef.current;
      if (!channel || !profile) return;

      const now = Date.now();
      if (isTyping && now - lastTypingEmitRef.current < 1200) {
        // Refresh auto-stop timer even when throttled
        if (stopTypingTimerRef.current) window.clearTimeout(stopTypingTimerRef.current);
        stopTypingTimerRef.current = window.setTimeout(() => {
          sendTypingSignal(false);
        }, 2600);
        return;
      }

      lastTypingEmitRef.current = isTyping ? now : 0;
      channel
        .send({
          type: 'broadcast',
          event: 'typing',
          payload: {
            user_id: profile.id,
            username: profile.username,
            is_typing: isTyping,
          },
        })
        .catch(() => undefined);

      if (stopTypingTimerRef.current) {
        window.clearTimeout(stopTypingTimerRef.current);
      }
      if (isTyping) {
        stopTypingTimerRef.current = window.setTimeout(() => {
          channel
            .send({
              type: 'broadcast',
              event: 'typing',
              payload: {
                user_id: profile.id,
                username: profile.username,
                is_typing: false,
              },
            })
            .catch(() => undefined);
        }, 2600);
      }
    },
    [profile]
  );

  return {
    onlineUsers,
    typingUsers,
    sendTypingSignal,
  };
}
