import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Compass,
  Hash,
  Home,
  LogOut,
  Menu,
  MessageSquarePlus,
  Plus,
  Search,
  Settings,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeGroups } from '../../hooks/useRealtimeGroups';
import { Avatar } from '../ui/Avatar';
import { BrandLogo } from '../ui/BrandLogo';
import { GroupListSkeleton } from '../ui/Skeletons';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { SearchModal } from '../modals/SearchModal';
import { NotificationsModal } from '../modals/NotificationsModal';
import { formatRelativeTime } from '../../lib/constants';

interface AppLayoutProps {
  children: React.ReactNode;
  hideMobileBottomNav?: boolean;
}

export function AppLayout({ children, hideMobileBottomNav = false }: AppLayoutProps) {
  const { profile, clearLocalSession, addToast } = useAuth();
  const { groupId } = useParams<{ groupId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const { groups, notifications, unreadTotal, loadingGroups, reloadGroups } =
    useRealtimeGroups(groupId);

  const [sidebarFilter, setSidebarFilter] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const filteredGroups = useMemo(() => {
    const q = sidebarFilter.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) => g.name.toLowerCase().includes(q));
  }, [groups, sidebarFilter]);

  const handleConfirmLogout = async () => {
    try {
      await clearLocalSession();
      setLogoutConfirmOpen(false);
      navigate('/welcome', { replace: true });
      addToast({ type: 'info', title: 'Session cleared' });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Sign out failed',
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#111111] border-r border-[#292929]">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#292929] shrink-0">
        <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)}>
          <BrandLogo size="sm" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-white hover:bg-[#202020]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* User profile summary */}
      {profile && (
        <div className="p-4 border-b border-[#292929]">
          <Link
            to="/profile"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 p-2.5 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] transition-colors"
          >
            <Avatar src={profile.avatar_url} name={profile.username} size="md" isOnline />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">{profile.username}</p>
              <p className="text-xs text-[#22C55E]">Online now</p>
            </div>
          </Link>

          {/* Primary Group Actions */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link
              to="/groups/new"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#B51226] hover:bg-[#EF233C] text-white text-xs font-semibold transition-all shadow-[0_0_20px_rgba(181,18,38,0.28)] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Create
            </Link>
            <Link
              to="/groups/join"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5 text-[#EF233C]" />
              Join Code
            </Link>
          </div>
        </div>
      )}

      {/* Search Groups */}
      <div className="px-4 pt-4 pb-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#71717A]" />
          <input
            type="text"
            value={sidebarFilter}
            onChange={(e) => setSidebarFilter(e.target.value)}
            placeholder="Filter groups..."
            aria-label="Filter groups"
            className="w-full rounded-xl bg-[#171717] border border-[#292929] pl-8 pr-3 py-2 text-xs text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#EF233C] transition-colors"
          />
        </div>
      </div>

      {/* My Groups */}
      <div className="flex-1 overflow-y-auto px-3 py-2">
        <div className="flex items-center justify-between px-2 mb-2">
          <span className="text-xs font-medium text-[#A1A1AA]">
            My Groups ({groups.length})
          </span>
          <Link
            to="/dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className={`text-xs transition-colors ${
              location.pathname === '/dashboard'
                ? 'text-[#EF233C] font-medium'
                : 'text-[#71717A] hover:text-white'
            }`}
          >
            Overview
          </Link>
        </div>

        {loadingGroups ? (
          <GroupListSkeleton />
        ) : filteredGroups.length === 0 ? (
          <div className="px-2 py-6 text-center rounded-xl bg-[#171717]/40 border border-[#292929]/60">
            <MessageSquarePlus className="h-5 w-5 text-[#71717A] mx-auto" />
            <p className="mt-2 text-xs text-[#A1A1AA]">
              {groups.length === 0 ? 'No groups joined yet' : 'No groups match your search'}
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredGroups.map((g) => {
              const active = groupId === g.id;
              return (
                <Link
                  key={g.id}
                  to={`/groups/${g.id}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 p-2.5 rounded-xl border transition-all ${
                    active
                      ? 'bg-[#B51226]/15 border-[#B51226]/60 text-white'
                      : 'bg-transparent border-transparent hover:bg-[#171717] hover:border-[#292929] text-[#E4E4E7]'
                  }`}
                >
                  <Avatar src={g.avatar_url} name={g.name} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{g.name}</span>
                      {g.unread_count > 0 && !active ? (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#EF233C] text-white text-[11px] font-mono font-semibold flex items-center justify-center shrink-0">
                          {g.unread_count > 99 ? '99+' : g.unread_count}
                        </span>
                      ) : g.last_message ? (
                        <span className="text-[11px] font-mono tabular-nums text-[#71717A] shrink-0">
                          {formatRelativeTime(g.last_message.created_at)}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[#A1A1AA] truncate mt-0.5">
                      {g.last_message
                        ? `${g.last_message.sender_username}: ${g.last_message.content}`
                        : `${g.member_count} ${g.member_count === 1 ? 'member' : 'members'}`}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="p-3 border-t border-[#292929] space-y-1 shrink-0">
        <Link
          to="/settings"
          onClick={() => setMobileMenuOpen(false)}
          className={`min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${
            location.pathname === '/settings'
              ? 'bg-[#202020] text-white font-medium'
              : 'text-[#A1A1AA] hover:text-white hover:bg-[#171717]'
          }`}
        >
          <Settings className="h-4 w-4" />
          Settings
        </Link>
        <button
          type="button"
          onClick={() => setLogoutConfirmOpen(true)}
          className="w-full min-h-[42px] flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-[#A1A1AA] hover:text-[#EF233C] hover:bg-[#B51226]/10 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Clear Session &amp; Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-[100dvh] flex bg-[#090909] text-white overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[276px] shrink-0 h-full">{sidebarContent}</aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[290px] max-w-[85vw] h-full"
            >
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar */}
        <header className="h-14 lg:h-16 px-4 lg:px-6 border-b border-[#292929] bg-[#090909]/90 backdrop-blur-md flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-white hover:bg-[#171717]"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2.5 h-10 px-3.5 rounded-xl bg-[#111111] hover:bg-[#171717] border border-[#292929] text-sm text-[#A1A1AA] hover:text-white transition-colors w-full max-w-[260px] sm:w-[260px] cursor-pointer"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="truncate">Search groups &amp; messages</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label="Notifications"
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#111111] hover:bg-[#171717] border border-[#292929] text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadTotal > 0 && (
                <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#EF233C]" />
              )}
            </button>

            <Link
              to="/settings"
              aria-label="Settings"
              className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[#111111] hover:bg-[#171717] border border-[#292929] text-[#A1A1AA] hover:text-white transition-colors"
            >
              <Settings className="h-4 w-4" />
            </Link>

            {profile && (
              <Link
                to="/profile"
                aria-label="User profile"
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-xl hover:bg-[#171717] transition-colors"
              >
                <Avatar src={profile.avatar_url} name={profile.username} size="sm" isOnline />
                <span className="hidden md:inline text-sm font-medium text-white max-w-[120px] truncate">
                  {profile.username}
                </span>
              </Link>
            )}
          </div>
        </header>

        {/* Main Scrollable Viewport */}
        <main
          className={`flex-1 min-h-0 overflow-y-auto ${
            hideMobileBottomNav ? '' : 'pb-16 lg:pb-0'
          }`}
        >
          {children}
        </main>

        {/* Mobile Thumb Navigation Bar (<= 56px, well under 15% viewport height) */}
        {!hideMobileBottomNav && (
          <nav
            aria-label="Mobile navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#111111]/95 backdrop-blur-md border-t border-[#292929] grid grid-cols-4 items-center px-2"
          >
            <Link
              to="/dashboard"
              className={`flex flex-col items-center justify-center h-full text-[11px] font-medium ${
                location.pathname === '/dashboard' ? 'text-[#EF233C]' : 'text-[#A1A1AA]'
              }`}
            >
              <Home className="h-5 w-5 mb-0.5" />
              <span>Home</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={`flex flex-col items-center justify-center h-full text-[11px] font-medium ${
                location.pathname.startsWith('/groups') ? 'text-[#EF233C]' : 'text-[#A1A1AA]'
              }`}
            >
              <Hash className="h-5 w-5 mb-0.5" />
              <span>Groups</span>
            </button>
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="relative flex flex-col items-center justify-center h-full text-[11px] font-medium text-[#A1A1AA]"
            >
              <Bell className="h-5 w-5 mb-0.5" />
              <span>Alerts</span>
              {unreadTotal > 0 && (
                <span className="absolute top-2 right-[28%] h-2 w-2 rounded-full bg-[#EF233C]" />
              )}
            </button>
            <Link
              to="/profile"
              className={`flex flex-col items-center justify-center h-full text-[11px] font-medium ${
                location.pathname === '/profile' || location.pathname === '/settings'
                  ? 'text-[#EF233C]'
                  : 'text-[#A1A1AA]'
              }`}
            >
              <UserIcon className="h-5 w-5 mb-0.5" />
              <span>Profile</span>
            </Link>
          </nav>
        )}
      </div>

      {/* Modals */}
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} groups={groups} />
      <NotificationsModal
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        onRefresh={reloadGroups}
      />
      <ConfirmDialog
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Sign out of ConnectX?"
        description="Signing out of an anonymous session removes your local credentials. Without an account recovery method, this profile and its group memberships cannot be restored."
        confirmLabel="Clear Session & Sign Out"
      />
    </div>
  );
}
