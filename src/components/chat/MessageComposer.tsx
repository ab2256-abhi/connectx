import React, { useEffect, useRef, useState } from 'react';
import { Send, Smile } from 'lucide-react';
import { MAX_MESSAGE_LENGTH, QUICK_EMOJIS } from '../../lib/constants';

interface MessageComposerProps {
  disabled?: boolean;
  onSend: (content: string) => Promise<void>;
  onTyping: (isTyping: boolean) => void;
}

export function MessageComposer({ disabled = false, onSend, onTyping }: MessageComposerProps) {
  const [text, setText] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const emojiWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [text]);

  useEffect(() => {
    if (!emojiOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiWrapperRef.current && !emojiWrapperRef.current.contains(e.target as Node)) {
        setEmojiOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [emojiOpen]);

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    setText('');
    setEmojiOpen(false);
    onTyping(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    await onSend(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const next = e.target.value.slice(0, MAX_MESSAGE_LENGTH);
    setText(next);
    onTyping(next.trim().length > 0);
  };

  const insertEmoji = (emoji: string) => {
    setText((prev) => `${prev}${emoji}`.slice(0, MAX_MESSAGE_LENGTH));
    onTyping(true);
    textareaRef.current?.focus();
  };

  const remaining = MAX_MESSAGE_LENGTH - text.length;

  return (
    <div className="px-4 sm:px-6 py-3.5 border-t border-[#292929] bg-[#090909]/95 backdrop-blur-md shrink-0">
      <div className="relative flex items-end gap-2 rounded-2xl bg-[#111111] border border-[#292929] focus-within:border-[#EF233C] transition-colors p-2">
        <div ref={emojiWrapperRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setEmojiOpen((prev) => !prev)}
            disabled={disabled}
            aria-label="Insert emoji"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-white hover:bg-[#202020] transition-colors cursor-pointer disabled:opacity-40"
          >
            <Smile className="h-5 w-5" />
          </button>

          {emojiOpen && (
            <div className="absolute bottom-12 left-0 z-20 w-60 p-2.5 rounded-2xl bg-[#171717] border border-[#292929] shadow-[0_16px_48px_rgba(0,0,0,0.7)] grid grid-cols-4 gap-1">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => insertEmoji(emoji)}
                  className="h-10 rounded-xl hover:bg-[#202020] text-lg flex items-center justify-center transition-colors cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder="Message group... (Enter to send, Shift+Enter for newline)"
          className="flex-1 bg-transparent resize-none py-2 px-1 text-sm sm:text-[15px] text-white placeholder:text-[#71717A] focus:outline-none max-h-36 leading-relaxed"
        />

        {remaining < 250 && (
          <span
            className={`text-[11px] font-mono tabular-nums self-center px-1 ${
              remaining < 50 ? 'text-[#EF233C]' : 'text-[#71717A]'
            }`}
          >
            {remaining}
          </span>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={disabled || text.trim().length === 0}
          aria-label="Send message"
          className="min-h-[40px] min-w-[40px] px-3.5 rounded-xl bg-[#B51226] hover:bg-[#EF233C] disabled:bg-[#202020] disabled:text-[#71717A] text-white flex items-center justify-center gap-1.5 text-sm font-semibold transition-all cursor-pointer disabled:cursor-not-allowed shrink-0"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </div>
    </div>
  );
}
