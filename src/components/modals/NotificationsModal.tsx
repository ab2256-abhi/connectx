import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellOff, CheckCheck, MessageSquare } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useAuth } from '../../context/AuthContext';
import { markAllNotificationsRead, markGroupNotificationsRead } from '../../services/messageService';
import { formatRelativeTime } from '../../lib/constants';
import type { NotificationItem } from '../../types';

interface NotificationsModalProps {
  open: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onRefresh: () => Promise<void>;
}

export function NotificationsModal({
  open,
  onClose,
  notifications,
  onRefresh,
}: NotificationsModalProps) {
  const { user, addToast } = useAuth();
  const navigate = useNavigate();
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkAll = async () => {
    if (!user || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead(user.id);
      await onRefresh();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not update notifications',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setMarkingAll(false);
    }
  };

  const handleOpenNotification = async (item: NotificationItem) => {
    if (user && !item.is_read) {
      await markGroupNotificationsRead(user.id, item.group_id).catch(() => undefined);
      await onRefresh();
    }
    onClose();
    navigate(`/groups/${item.group_id}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Notifications"
      subtitle={
        unreadCount > 0
          ? `${unreadCount} unread message ${unreadCount === 1 ? 'alert' : 'alerts'}`
          : 'You are all caught up'
      }
      maxWidthClass="max-w-md"
    >
      {unreadCount > 0 && (
        <div className="flex justify-end mb-3">
          <button
            type="button"
            onClick={handleMarkAll}
            disabled={markingAll}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EF233C] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            {markingAll ? 'Marking...' : 'Mark all as read'}
          </button>
        </div>
      )}

      {notifications.length === 0 ? (
        <div className="py-10 text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#171717] border border-[#292929] flex items-center justify-center text-[#A1A1AA]">
            <BellOff className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-medium text-white">No notifications yet</p>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            New messages from your groups will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleOpenNotification(item)}
              className={`w-full flex items-start gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                item.is_read
                  ? 'bg-[#171717]/40 border-[#292929]/60 hover:bg-[#171717]'
                  : 'bg-[#171717] border-[#B51226]/50 hover:border-[#EF233C]'
              }`}
            >
              <div className="h-8 w-8 rounded-lg bg-[#202020] border border-[#292929] flex items-center justify-center shrink-0 mt-0.5">
                <MessageSquare className="h-4 w-4 text-[#EF233C]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-white truncate">
                    {item.sender_username || 'Member'} in {item.group_name || 'Group'}
                  </span>
                  <span className="font-mono tabular-nums text-[#71717A] shrink-0">
                    {formatRelativeTime(item.created_at)}
                  </span>
                </div>
                {item.message_content && (
                  <p className="mt-1 text-xs text-[#A1A1AA] line-clamp-2">
                    {item.message_content}
                  </p>
                )}
              </div>
              {!item.is_read && (
                <span className="h-2 w-2 rounded-full bg-[#EF233C] shrink-0 mt-2" />
              )}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
