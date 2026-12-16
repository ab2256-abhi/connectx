import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { GroupInfoPanel } from '../components/chat/GroupInfoPanel';
import { GroupListSkeleton } from '../components/ui/Skeletons';
import { useAuth } from '../context/AuthContext';
import { useGroupPresence } from '../hooks/useGroupPresence';
import { fetchGroupDetail, fetchGroupMembers } from '../services/groupService';
import type { GroupMember, GroupWithMeta } from '../types';

export function GroupInfoPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const { user, profile } = useAuth();
  const [group, setGroup] = useState<GroupWithMeta | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { onlineUsers } = useGroupPresence(groupId, profile);

  const loadData = useCallback(async () => {
    if (!groupId || !user) return;
    try {
      const [detail, memberList] = await Promise.all([
        fetchGroupDetail(groupId, user.id),
        fetchGroupMembers(groupId),
      ]);
      if (!detail) {
        setError('Group not found or access denied.');
        setGroup(null);
      } else {
        setError(null);
        setGroup(detail);
        setMembers(memberList);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load group details.');
    } finally {
      setLoading(false);
    }
  }, [groupId, user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        <Link
          to={groupId ? `/groups/${groupId}` : '/dashboard'}
          className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Group Chat
        </Link>

        {loading ? (
          <div className="rounded-2xl bg-[#111111] border border-[#292929] p-6">
            <GroupListSkeleton />
          </div>
        ) : error || !group ? (
          <div className="rounded-2xl bg-[#111111] border border-[#292929] p-8 text-center">
            <ShieldAlert className="h-7 w-7 text-[#EF233C] mx-auto" />
            <h1 className="mt-3 font-display text-xl font-semibold text-white">
              Group Unavailable
            </h1>
            <p className="mt-1.5 text-sm text-[#A1A1AA]">
              {error || 'You do not have access to this group.'}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#111111] border border-[#292929] p-6 sm:p-8">
            <GroupInfoPanel
              group={group}
              members={members}
              onlineUsers={onlineUsers}
              onGroupUpdated={loadData}
            />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
