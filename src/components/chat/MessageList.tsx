import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowUp, Check, Clock, MessageCircle, RotateCcw } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { MessageListSkeleton } from '../ui/Skeletons';
import { formatDateSeparator, formatMessageTime } from '../../lib/constants';
import type { Message } from '../../types';

interface MessageListProps {
  messages: Message[];
  currentUserId: string;
  loading: boolean;
  loadingOlder: boolean;
  hasMoreOlder: boolean;
  compact: boolean;
  onLoadOlder: () => Promise<void>;
  onRetryMessage: (msg: Message) => void;
}

export function MessageList({
  messages,
  currentUserId,
  loading,
  loadingOlder,
  hasMoreOlder,
  compact,
  onLoadOlder,
  onRetryMessage,
}: MessageListProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const prevScrollHeightRef = useRef<number>(0);
  const isPrependingRef = useRef<boolean>(false);
  const prevLastMsgIdRef = useRef<string | null>(null);

  const handleLoadOlderClick = async () => {
    const el = scrollRef.current;
    if (!el || loadingOlder || !hasMoreOlder) return;
    prevScrollHeightRef.current = el.scrollHeight;
    isPrependingRef.current = true;
    await onLoadOlder();
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || loadingOlder || !hasMoreOlder) return;
    if (el.scrollTop < 64) {
      handleLoadOlderClick();
    }
  };

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    if (isPrependingRef.current) {
      const diff = el.scrollHeight - prevScrollHeightRef.current;
      el.scrollTop = diff;
      isPrependingRef.current = false;
      return;
    }

    const lastMsg = messages[messages.length - 1];
    const lastKey = lastMsg ? lastMsg.localId || lastMsg.id : null;
    if (lastKey && lastKey !== prevLastMsgIdRef.current) {
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      const isOwn = lastMsg?.sender_id === currentUserId;
      if (prevLastMsgIdRef.current === null || distanceFromBottom < 220 || isOwn) {
        el.scrollTo({
          top: el.scrollHeight,
          behavior: prevLastMsgIdRef.current === null ? 'auto' : 'smooth',
        });
      }
      prevLastMsgIdRef.current = lastKey;
    }
  }, [messages, currentUserId]);

  useEffect(() => {
    prevLastMsgIdRef.current = null;
  }, [loading]);

  if (loading) {
    return (
      <div className="flex-1 overflow-y-auto">
        <MessageListSkeleton />
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
        <div className="h-14 w-14 rounded-2xl bg-[#171717] border border-[#292929] flex items-center justify-center text-[#EF233C]">
          <MessageCircle className="h-6 w-6" />
        </div>
        <h3 className="mt-4 font-display text-lg font-semibold text-white">
          Start the conversation
        </h3>
        <p className="mt-1.5 text-sm text-[#A1A1AA] max-w-sm">
          No messages have been sent in this group yet. Say hello below—messages appear instantly for everyone online.
        </p>
      </div>
    );
  }

  let lastDateLabel = '';

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-2"
    >
      {hasMoreOlder && (
        <div className="flex justify-center pb-3">
          <button
            type="button"
            onClick={handleLoadOlderClick}
            disabled={loadingOlder}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            {loadingOlder ? 'Loading history...' : 'Load older messages'}
          </button>
        </div>
      )}

      {messages.map((msg, idx) => {
        const isOwn = msg.sender_id === currentUserId;
        const dateLabel = formatDateSeparator(msg.created_at);
        const showDateSeparator = dateLabel !== lastDateLabel;
        lastDateLabel = dateLabel;

        const prevMsg = idx > 0 ? messages[idx - 1] : null;
        const sameSenderAsPrev =
          !showDateSeparator &&
          prevMsg &&
          prevMsg.sender_id === msg.sender_id &&
          new Date(msg.created_at).getTime() - new Date(prevMsg.created_at).getTime() < 5 * 60 * 1000;

        const senderName = msg.sender?.username || (isOwn ? 'You' : 'Member');

        return (
          <React.Fragment key={msg.localId || msg.id}>
            {showDateSeparator && (
              <div className="flex items-center gap-3 py-3">
                <div className="flex-1 h-px bg-[#292929]" />
                <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
                  {dateLabel}
                </span>
                <div className="flex-1 h-px bg-[#292929]" />
              </div>
            )}

            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className={`flex items-end gap-2.5 ${isOwn ? 'justify-end' : 'justify-start'} ${
                sameSenderAsPrev ? 'mt-0.5' : 'mt-3'
              }`}
            >
              {!isOwn && (
                <div className="w-8 shrink-0">
                  {!sameSenderAsPrev && (
                    <Avatar src={msg.sender?.avatar_url} name={senderName} size="xs" />
                  )}
                </div>
              )}

              <div
                className={`flex flex-col max-w-[82%] sm:max-w-[70%] ${
                  isOwn ? 'items-end' : 'items-start'
                }`}
              >
                {!sameSenderAsPrev && (
                  <div className="flex items-center gap-2 mb-1 px-1 text-xs">
                    <span className="font-medium text-[#E4E4E7]">
                      {isOwn ? 'You' : senderName}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-[#71717A]">
                      {formatMessageTime(msg.created_at)}
                    </span>
                  </div>
                )}

                <div
                  className={`rounded-2xl ${
                    compact ? 'px-3.5 py-2 text-sm' : 'px-4 py-2.5 text-[15px]'
                  } leading-relaxed whitespace-pre-wrap break-words ${
                    isOwn
                      ? 'bg-[#B51226] text-white rounded-br-md shadow-[0_6px_20px_rgba(181,18,38,0.22)]'
                      : 'bg-[#171717] text-white border border-[#292929] rounded-bl-md'
                  } ${msg.status === 'sending' ? 'opacity-80' : ''}`}
                >
                  {msg.content}
                </div>

                {isOwn && (
                  <div className="flex items-center gap-1.5 mt-1 px-1 text-[11px] text-[#71717A]">
                    {sameSenderAsPrev && (
                      <span className="font-mono tabular-nums">
                        {formatMessageTime(msg.created_at)}
                      </span>
                    )}
                    {msg.status === 'sending' && (
                      <span className="inline-flex items-center gap-1 text-[#A1A1AA]">
                        <Clock className="h-3 w-3" />
                        Sending
                      </span>
                    )}
                    {(!msg.status || msg.status === 'sent') && (
                      <span className="inline-flex items-center gap-1 text-[#A1A1AA]">
                        <Check className="h-3 w-3 text-[#22C55E]" />
                        Sent
                      </span>
                    )}
                    {msg.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => onRetryMessage(msg)}
                        className="inline-flex items-center gap-1 text-[#EF233C] hover:underline cursor-pointer"
                      >
                        <AlertCircle className="h-3 w-3" />
                        Failed · Retry
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </React.Fragment>
        );
      })}
    </div>
  );
}
