import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Info,
  MoreVertical,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { Avatar } from '../components/ui/Avatar';
import { MessageList } from '../components/chat/MessageList';
import { MessageComposer } from '../components/chat/MessageComposer';
import { GroupInfoPanel } from '../components/chat/GroupInfoPanel';
import { useAuth } from '../context/AuthContext';
import { useGroupPresence } from '../hooks/useGroupPresence';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { fetchGroupDetail, fetchGroupMembers } from '../services/groupService';
import {
  fetchGroupMessages,
  markGroupNotificationsRead,
  sendGroupMessage,
} from '../services/messageService';
import type { GroupMember, GroupWithMeta, Message } from '../types';

export function GroupChatPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const { user, profile, preferences, addToast } = useAuth();
  const navigate = useNavigate();

  const [group, setGroup] = useState<GroupWithMeta | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingGroup, setLoadingGroup] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const membersRef = React.useRef<GroupMember[]>([]);

  useEffect(() => {
    membersRef.current = members;
  }, [members]);

  const { onlineUsers, typingUsers, sendTypingSignal } = useGroupPresence(groupId, profile);

  const loadGroupAndMembers = useCallback(async () => {
    if (!groupId || !user || !isSupabaseConfigured) return;
    try {
      const [detail, memberList] = await Promise.all([
        fetchGroupDetail(groupId, user.id),
        fetchGroupMembers(groupId),
      ]);
      if (!detail) {
        setAccessError('Group not found or you do not have permission to view this room.');
        setGroup(null);
      } else {
        setAccessError(null);
        setGroup(detail);
        setMembers(memberList);
      }
    } catch (err) {
      setAccessError(err instanceof Error ? err.message : 'Could not load group.');
    } finally {
      setLoadingGroup(false);
    }
  }, [groupId, user]);

  useEffect(() => {
    setLoadingGroup(true);
    setLoadingMessages(true);
    setMessages([]);
    setInfoDrawerOpen(false);
    setMoreMenuOpen(false);

    if (!groupId || !user || !isSupabaseConfigured) return;

    loadGroupAndMembers();

    fetchGroupMessages(groupId)
      .then(({ messages: initial, hasMore }) => {
        setMessages(initial);
        setHasMoreOlder(hasMore);
        markGroupNotificationsRead(user.id, groupId).catch(() => undefined);
      })
      .catch((err) => {
        addToast({
          type: 'error',
          title: 'Failed to load messages',
          description: err instanceof Error ? err.message : undefined,
        });
      })
      .finally(() => {
        setLoadingMessages(false);
      });
  }, [groupId, user, loadGroupAndMembers, addToast]);

  // Real-time Postgres Changes subscription for messages & membership changes in this group
  useEffect(() => {
    if (!isSupabaseConfigured || !groupId || !user) return;
    const supabase = getSupabaseClient();
    const channelName = `room-db:${groupId}:${Math.random().toString(36).slice(2, 10)}`;

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `group_id=eq.${groupId}`,
        },
        async (payload) => {
          const inserted = payload.new as {
            id: string;
            group_id: string;
            sender_id: string;
            content: string;
            created_at: string;
            edited_at: string | null;
          };

          // Lookup sender profile from current member list or fetch
          let senderProfile = membersRef.current.find((m) => m.user_id === inserted.sender_id)?.profile;
          if (!senderProfile) {
            const { data } = await supabase
              .from('profiles')
              .select('id, username, avatar_url')
              .eq('id', inserted.sender_id)
              .maybeSingle();
            if (data) senderProfile = data as GroupMember['profile'];
          }

          setMessages((prev) => {
            if (prev.some((m) => m.id === inserted.id)) return prev;
            return [
              ...prev,
              {
                ...inserted,
                sender: senderProfile
                  ? {
                      id: senderProfile.id,
                      username: senderProfile.username,
                      avatar_url: senderProfile.avatar_url,
                    }
                  : undefined,
                status: 'sent',
              },
            ];
          });

          if (inserted.sender_id !== user.id) {
            markGroupNotificationsRead(user.id, groupId).catch(() => undefined);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'messages',
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          const oldId = (payload.old as { id?: string })?.id;
          if (oldId) {
            setMessages((prev) => prev.filter((m) => m.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'group_members',
          filter: `group_id=eq.${groupId}`,
        },
        (payload) => {
          if (
            payload.eventType === 'DELETE' &&
            (payload.old as { user_id?: string })?.user_id === user.id
          ) {
            addToast({ type: 'info', title: 'You are no longer a member of this group' });
            navigate('/dashboard', { replace: true });
            return;
          }
          loadGroupAndMembers();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'groups',
          filter: `id=eq.${groupId}`,
        },
        () => {
          loadGroupAndMembers();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'groups',
          filter: `id=eq.${groupId}`,
        },
        () => {
          addToast({ type: 'info', title: 'This group was deleted' });
          navigate('/dashboard', { replace: true });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [groupId, user, loadGroupAndMembers, navigate, addToast]);

  const handleLoadOlder = async () => {
    if (!groupId || loadingOlder || !hasMoreOlder || messages.length === 0) return;
    setLoadingOlder(true);
    try {
      const oldestIso = messages[0].created_at;
      const { messages: older, hasMore } = await fetchGroupMessages(groupId, oldestIso);
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const uniqueOlder = older.filter((m) => !existingIds.has(m.id));
        return [...uniqueOlder, ...prev];
      });
      setHasMoreOlder(hasMore);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Failed to load history',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoadingOlder(false);
    }
  };

  const dispatchMessage = async (content: string, existingLocalId?: string) => {
    if (!groupId || !user || !profile) return;
    const localId = existingLocalId || `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const optimistic: Message = {
      id: localId,
      localId,
      group_id: groupId,
      sender_id: user.id,
      content,
      created_at: new Date().toISOString(),
      edited_at: null,
      sender: {
        id: profile.id,
        username: profile.username,
        avatar_url: profile.avatar_url,
      },
      status: 'sending',
    };

    setMessages((prev) => {
      if (existingLocalId) {
        return prev.map((m) => (m.localId === existingLocalId ? optimistic : m));
      }
      return [...prev, optimistic];
    });

    try {
      const saved = await sendGroupMessage({
        groupId,
        senderId: user.id,
        content,
      });

      setMessages((prev) => {
        const alreadyInsertedViaRealtime = prev.some(
          (m) => m.id === saved.id && m.localId !== localId
        );
        if (alreadyInsertedViaRealtime) {
          return prev.filter((m) => m.localId !== localId);
        }
        return prev.map((m) =>
          m.localId === localId ? { ...saved, status: 'sent', localId } : m
        );
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Message could not be sent.';
      setMessages((prev) =>
        prev.map((m) => (m.localId === localId ? { ...m, status: 'failed' } : m))
      );
      addToast({
        type: 'error',
        title: 'Message delivery failed',
        description: errMsg,
      });
    }
  };

  const handleRetryMessage = (failedMsg: Message) => {
    dispatchMessage(failedMsg.content, failedMsg.localId || failedMsg.id);
  };

  const typingText =
    typingUsers.length === 0
      ? null
      : typingUsers.length === 1
        ? `${typingUsers[0].username} is typing...`
        : 'Several people are typing...';

  if (!loadingGroup && accessError) {
    return (
      <AppLayout>
        <div className="max-w-lg mx-auto px-4 py-16 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-[#B51226]/15 border border-[#EF233C]/30 flex items-center justify-center text-[#EF233C]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-white">
            Group Unavailable
          </h1>
          <p className="mt-2 text-sm text-[#A1A1AA]">{accessError}</p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#B51226] hover:bg-[#EF233C] text-white text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to Dashboard
          </Link>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout hideMobileBottomNav>
      <div className="h-full flex relative overflow-hidden">
        {/* Main Chat Column */}
        <div className="flex-1 flex flex-col min-w-0 h-full">
          {/* Chat Header */}
          <div className="h-16 px-4 sm:px-6 border-b border-[#292929] bg-[#0D0D0D] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                to="/dashboard"
                aria-label="Back to dashboard"
                className="lg:hidden min-h-[40px] min-w-[40px] -ml-1 flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-white hover:bg-[#171717]"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>

              {group ? (
                <>
                  <Avatar src={group.avatar_url} name={group.name} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1 className="font-display text-base sm:text-lg font-semibold text-white truncate">
                        {group.name}
                      </h1>
                    </div>
                    <p className="text-xs text-[#A1A1AA] truncate">
                      <span className="font-mono tabular-nums">
                        {members.length} {members.length === 1 ? 'member' : 'members'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums text-[#22C55E]">
                        {Math.max(1, onlineUsers.length)} online
                      </span>
                      {group.description && (
                        <>
                          <span className="hidden md:inline" aria-hidden="true">
                            {' '}
                            ·{' '}
                          </span>
                          <span className="hidden md:inline">{group.description}</span>
                        </>
                      )}
                    </p>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-3 animate-pulse">
                  <div className="h-10 w-10 rounded-xl bg-[#202020]" />
                  <div className="space-y-1.5">
                    <div className="h-4 w-32 rounded bg-[#202020]" />
                    <div className="h-3 w-24 rounded bg-[#202020]" />
                  </div>
                </div>
              )}
            </div>

            {group && (
              <div className="flex items-center gap-1.5 shrink-0 relative">
                <button
                  type="button"
                  onClick={() => setInfoDrawerOpen((prev) => !prev)}
                  aria-label="Group information"
                  className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    infoDrawerOpen
                      ? 'bg-[#B51226]/20 border-[#EF233C]/50 text-white'
                      : 'bg-[#171717] hover:bg-[#202020] border-[#292929] text-[#E4E4E7]'
                  }`}
                >
                  <Info className="h-4 w-4 text-[#EF233C]" />
                  <span className="hidden sm:inline">Group Info</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((prev) => !prev)}
                  aria-label="More options"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                {moreMenuOpen && (
                  <div className="absolute right-0 top-12 z-30 w-52 rounded-2xl bg-[#171717] border border-[#292929] shadow-[0_16px_48px_rgba(0,0,0,0.75)] py-1.5">
                    <Link
                      to={`/groups/${group.id}/info`}
                      onClick={() => setMoreMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#E4E4E7] hover:bg-[#202020] hover:text-white"
                    >
                      <Users className="h-4 w-4 text-[#EF233C]" />
                      Full Group Details
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        setInfoDrawerOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#E4E4E7] hover:bg-[#202020] hover:text-white text-left cursor-pointer"
                    >
                      <Info className="h-4 w-4 text-[#A1A1AA]" />
                      Members &amp; Invite Code
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Messages */}
          {user && (
            <MessageList
              messages={messages}
              currentUserId={user.id}
              loading={loadingMessages}
              loadingOlder={loadingOlder}
              hasMoreOlder={hasMoreOlder}
              compact={preferences.compactMessages}
              onLoadOlder={handleLoadOlder}
              onRetryMessage={handleRetryMessage}
            />
          )}

          {/* Typing Indicator */}
          <div className="h-6 px-4 sm:px-6 flex items-center shrink-0">
            {typingText && (
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="text-xs text-[#A1A1AA] flex items-center gap-2"
              >
                <span className="inline-flex gap-0.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#EF233C] animate-bounce" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#EF233C] animate-bounce [animation-delay:120ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#EF233C] animate-bounce [animation-delay:240ms]" />
                </span>
                {typingText}
              </motion.p>
            )}
          </div>

          {/* Composer */}
          <MessageComposer
            disabled={!group || !group.is_active}
            onSend={(content) => dispatchMessage(content)}
            onTyping={sendTypingSignal}
          />
        </div>

        {/* Group Information Side Drawer */}
        <AnimatePresence>
          {infoDrawerOpen && group && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setInfoDrawerOpen(false)}
                className="xl:hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
              />
              <motion.aside
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="fixed xl:static right-0 top-0 bottom-0 z-50 w-full max-w-sm xl:w-[360px] bg-[#111111] border-l border-[#292929] flex flex-col h-full shrink-0"
              >
                <div className="h-16 px-5 border-b border-[#292929] flex items-center justify-between shrink-0">
                  <span className="font-display text-base font-semibold text-white">
                    Group Information
                  </span>
                  <button
                    type="button"
                    onClick={() => setInfoDrawerOpen(false)}
                    aria-label="Close group info"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-white hover:bg-[#202020] cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-5">
                  <GroupInfoPanel
                    group={group}
                    members={members}
                    onlineUsers={onlineUsers}
                    onGroupUpdated={loadGroupAndMembers}
                  />
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </div>
    </AppLayout>
  );
}
