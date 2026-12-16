import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Hash, MessageSquare, Search } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Avatar } from '../ui/Avatar';
import { searchMessages } from '../../services/messageService';
import { formatRelativeTime } from '../../lib/constants';
import type { GroupWithMeta, MessageSearchResult } from '../../types';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  groups: GroupWithMeta[];
}

export function SearchModal({ open, onClose, groups }: SearchModalProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [messageResults, setMessageResults] = useState<MessageSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const matchingGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups.slice(0, 6);
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q)
    );
  }, [groups, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setMessageResults([]);
      setSearchError(null);
      return;
    }
  }, [open]);

  useEffect(() => {
    const clean = query.trim();
    if (!open || clean.length < 2) {
      setMessageResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await searchMessages(clean);
        if (!cancelled) setMessageResults(res);
      } catch (err) {
        if (!cancelled) {
          setSearchError(err instanceof Error ? err.message : 'Search failed.');
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const handleSelectGroup = (groupId: string) => {
    onClose();
    navigate(`/groups/${groupId}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Search ConnectX"
      subtitle="Find groups or search messages across conversations you belong to."
      maxWidthClass="max-w-xl"
    >
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#A1A1AA]" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search group names or message keywords..."
          className="w-full rounded-xl bg-[#171717] border border-[#292929] pl-10 pr-4 py-3 text-sm text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#EF233C] transition-colors"
        />
      </div>

      <div className="mt-5 space-y-6">
        <div>
          <p className="text-xs font-medium text-[#A1A1AA] mb-2.5">
            Groups ({matchingGroups.length})
          </p>
          {matchingGroups.length === 0 ? (
            <p className="text-sm text-[#71717A] py-3">No matching groups found.</p>
          ) : (
            <div className="space-y-1.5">
              {matchingGroups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => handleSelectGroup(group.id)}
                  className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl hover:bg-[#171717] border border-transparent hover:border-[#292929] transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={group.avatar_url} name={group.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{group.name}</p>
                      <p className="text-xs text-[#A1A1AA] truncate">
                        {group.member_count} {group.member_count === 1 ? 'member' : 'members'}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#71717A] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {query.trim().length >= 2 && (
          <div className="pt-4 border-t border-[#292929]">
            <p className="text-xs font-medium text-[#A1A1AA] mb-2.5">
              Messages {searching ? '(Searching...)' : `(${messageResults.length})`}
            </p>
            {searchError && (
              <p className="text-xs text-[#EF233C] py-2">{searchError}</p>
            )}
            {!searching && !searchError && messageResults.length === 0 && (
              <p className="text-sm text-[#71717A] py-3">
                No messages matched &ldquo;{query.trim()}&rdquo;.
              </p>
            )}
            <div className="space-y-1.5">
              {messageResults.map((msg) => (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => handleSelectGroup(msg.group_id)}
                  className="w-full flex items-start gap-3 p-3 rounded-xl bg-[#171717]/70 hover:bg-[#202020] border border-[#292929]/70 transition-colors text-left cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4 text-[#EF233C] mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#A1A1AA]">
                      <span className="truncate font-medium text-white/90">
                        <Hash className="inline h-3 w-3 mr-0.5 text-[#EF233C]" />
                        {msg.group_name} · {msg.sender_username}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatRelativeTime(msg.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#E4E4E7] line-clamp-2">{msg.content}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
