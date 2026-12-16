import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, MessageSquare, Plus, Users } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { Avatar } from '../components/ui/Avatar';
import { GroupListSkeleton } from '../components/ui/Skeletons';
import { useAuth } from '../context/AuthContext';
import { useRealtimeGroups } from '../hooks/useRealtimeGroups';
import { formatRelativeTime } from '../lib/constants';

export function DashboardPage() {
  const { profile } = useAuth();
  const { groups, unreadTotal, loadingGroups } = useRealtimeGroups();

  const recentConversations = groups.filter((g) => Boolean(g.last_message)).slice(0, 6);

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Welcome Hero Card */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="relative overflow-hidden rounded-2xl bg-[#111111] border border-[#292929] p-6 sm:p-8"
        >
          <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-radial from-[#B51226]/25 to-transparent blur-2xl" />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <p className="text-xs font-medium text-[#EF233C]">Connect without boundaries.</p>
              <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white">
                Welcome back, {profile?.username}
              </h1>
              <p className="mt-2 text-sm text-[#A1A1AA] max-w-xl">
                {groups.length === 0
                  ? 'Create your first group or enter an invitation code from a friend to start messaging in real time.'
                  : `You are active across ${groups.length} ${
                      groups.length === 1 ? 'group' : 'groups'
                    }${unreadTotal > 0 ? ` with ${unreadTotal} unread alerts` : ''}.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/groups/new"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#B51226] hover:bg-[#EF233C] text-white text-sm font-semibold inline-flex items-center gap-2 transition-all shadow-[0_0_24px_rgba(181,18,38,0.35)] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Create Group
              </Link>
              <Link
                to="/groups/join"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Compass className="h-4 w-4 text-[#EF233C]" />
                Join with Code
              </Link>
            </div>
          </div>
        </motion.section>

        {/* Empty State for New Users vs Active Groups */}
        {loadingGroups ? (
          <div className="rounded-2xl bg-[#111111] border border-[#292929] p-6">
            <GroupListSkeleton />
          </div>
        ) : groups.length === 0 ? (
          <section className="rounded-2xl bg-[#111111] border border-[#292929] p-8 sm:p-10 text-center">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-[#171717] border border-[#292929] flex items-center justify-center text-[#EF233C]">
              <Users className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-xl font-semibold text-white">
              Create your first group
            </h2>
            <p className="mt-2 text-sm text-[#A1A1AA] max-w-md mx-auto">
              Every ConnectX group generates a private 6-character invitation code. Share it with friends so they can join instantly.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/groups/new"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#B51226] hover:bg-[#EF233C] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Create a Group
              </Link>
              <Link
                to="/groups/join"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
              >
                Enter Invitation Code
              </Link>
            </div>
          </section>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Recently Active Groups */}
            <section className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-white">
                  Recently Active Groups
                </h2>
                <span className="text-xs font-mono tabular-nums text-[#A1A1AA]">
                  {groups.length} total
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {groups.slice(0, 6).map((group) => (
                  <Link
                    key={group.id}
                    to={`/groups/${group.id}`}
                    className="group p-4 rounded-2xl bg-[#111111] hover:bg-[#171717] border border-[#292929] hover:border-[#B51226]/60 transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={group.avatar_url} name={group.name} size="md" />
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-white truncate group-hover:text-[#EF233C] transition-colors">
                            {group.name}
                          </h3>
                          <p className="text-xs text-[#A1A1AA] font-mono tabular-nums">
                            {group.member_count} {group.member_count === 1 ? 'member' : 'members'} ·{' '}
                            {group.role === 'admin' ? 'Admin' : 'Member'}
                          </p>
                        </div>
                      </div>
                      {group.unread_count > 0 && (
                        <span className="min-w-[22px] h-5 px-1.5 rounded-full bg-[#EF233C] text-white text-[11px] font-mono font-semibold flex items-center justify-center shrink-0">
                          {group.unread_count}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-[#A1A1AA] line-clamp-2 min-h-[2rem]">
                      {group.description || 'No description added yet.'}
                    </p>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-[#292929]/70">
                      <span className="font-mono tabular-nums text-[#71717A]">
                        Active {formatRelativeTime(group.updated_at)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#E4E4E7] group-hover:text-[#EF233C] transition-colors">
                        Open chat
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            {/* Recent Conversations */}
            <section className="lg:col-span-5 space-y-3">
              <h2 className="font-display text-lg font-semibold text-white">
                Recent Conversations
              </h2>

              <div className="rounded-2xl bg-[#111111] border border-[#292929] divide-y divide-[#292929]/70 overflow-hidden">
                {recentConversations.length === 0 ? (
                  <div className="p-6 text-center">
                    <MessageSquare className="h-5 w-5 text-[#71717A] mx-auto" />
                    <p className="mt-2 text-sm text-[#A1A1AA]">
                      No messages sent yet. Open any group to start talking.
                    </p>
                  </div>
                ) : (
                  recentConversations.map((group) => (
                    <Link
                      key={group.id}
                      to={`/groups/${group.id}`}
                      className="flex items-start gap-3 p-4 hover:bg-[#171717] transition-colors"
                    >
                      <Avatar src={group.avatar_url} name={group.name} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-white truncate">
                            {group.name}
                          </span>
                          {group.last_message && (
                            <span className="text-[11px] font-mono tabular-nums text-[#71717A] shrink-0">
                              {formatRelativeTime(group.last_message.created_at)}
                            </span>
                          )}
                        </div>
                        {group.last_message && (
                          <p className="mt-1 text-xs text-[#A1A1AA] line-clamp-1">
                            <span className="text-[#E4E4E7] font-medium">
                              {group.last_message.sender_username}:
                            </span>{' '}
                            {group.last_message.content}
                          </p>
                        )}
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
