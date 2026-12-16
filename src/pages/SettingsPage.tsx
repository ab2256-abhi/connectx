import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  LogOut,
  Sliders,
  Trash2,
  User as UserIcon,
  Volume2,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { Avatar } from '../components/ui/Avatar';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';

export function SettingsPage() {
  const {
    user,
    profile,
    preferences,
    updatePreferences,
    logout,
    clearLocalSession,
    addToast,
  } = useAuth();
  const navigate = useNavigate();

  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleToggleBrowserNotifications = async () => {
    if (preferences.browserNotifications) {
      updatePreferences({ browserNotifications: false });
      addToast({ type: 'info', title: 'Browser notifications disabled' });
      return;
    }

    if (!('Notification' in window)) {
      addToast({
        type: 'error',
        title: 'Notifications unsupported',
        description: 'Your browser does not support desktop notifications.',
      });
      return;
    }

    if (Notification.permission === 'granted') {
      updatePreferences({ browserNotifications: true });
      addToast({ type: 'success', title: 'Browser notifications enabled' });
      return;
    }

    if (Notification.permission === 'denied') {
      addToast({
        type: 'error',
        title: 'Permission blocked',
        description: 'Allow notifications for this site in your browser settings.',
      });
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      updatePreferences({ browserNotifications: true });
      addToast({ type: 'success', title: 'Browser notifications enabled' });
    } else {
      updatePreferences({ browserNotifications: false });
      addToast({ type: 'info', title: 'Notification permission not granted' });
    }
  };

  const handleClearSession = async () => {
    setBusy(true);
    try {
      await clearLocalSession();
      setConfirmClear(false);
      navigate('/welcome', { replace: true });
      addToast({ type: 'info', title: 'Local session cleared' });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Action failed',
        description: err instanceof Error ? err.message : undefined,
      });
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await logout();
      setConfirmSignOut(false);
      navigate('/welcome', { replace: true });
      addToast({ type: 'info', title: 'Signed out' });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Sign out failed',
        description: err instanceof Error ? err.message : undefined,
      });
      setBusy(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>

        <div>
          <h1 className="font-display text-2xl font-bold text-white">Settings</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Manage your ConnectX identity, notification preferences, and local session.
          </p>
        </div>

        {/* Profile Summary */}
        {profile && (
          <section className="rounded-2xl bg-[#111111] border border-[#292929] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <Avatar src={profile.avatar_url} name={profile.username} size="lg" isOnline />
              <div className="min-w-0">
                <p className="text-base font-semibold text-white truncate">{profile.username}</p>
                <p className="text-xs text-[#A1A1AA] font-mono truncate">
                  Session ID: {user?.id.slice(0, 14)}...
                </p>
              </div>
            </div>
            <Link
              to="/profile"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-sm font-medium text-white inline-flex items-center justify-center gap-2 transition-colors shrink-0"
            >
              <UserIcon className="h-4 w-4 text-[#EF233C]" />
              Edit Profile
            </Link>
          </section>
        )}

        {/* Preferences */}
        <section className="rounded-2xl bg-[#111111] border border-[#292929] divide-y divide-[#292929]">
          <div className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Bell className="h-5 w-5 text-[#EF233C] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-white">Browser Notifications</p>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Receive desktop alerts for new messages when ConnectX is in the background.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.browserNotifications}
              onClick={handleToggleBrowserNotifications}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                preferences.browserNotifications ? 'bg-[#B51226]' : 'bg-[#292929]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  preferences.browserNotifications ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Volume2 className="h-5 w-5 text-[#EF233C] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-white">Message Sound Alerts</p>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Play a subtle chime when incoming messages arrive in other groups.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.soundEnabled}
              onClick={() => updatePreferences({ soundEnabled: !preferences.soundEnabled })}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                preferences.soundEnabled ? 'bg-[#B51226]' : 'bg-[#292929]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  preferences.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="p-5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Sliders className="h-5 w-5 text-[#EF233C] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-white">Compact Message Density</p>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Tighten message bubble padding for viewing longer threads.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.compactMessages}
              onClick={() => updatePreferences({ compactMessages: !preferences.compactMessages })}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                preferences.compactMessages ? 'bg-[#B51226]' : 'bg-[#292929]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  preferences.compactMessages ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Account & Anonymous Warning */}
        <section className="rounded-2xl bg-[#111111] border border-[#292929] p-6 space-y-4">
          <div className="flex items-start gap-3 p-4 rounded-xl bg-[#B51226]/10 border border-[#EF233C]/30">
            <AlertTriangle className="h-5 w-5 text-[#EF233C] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-[#E4E4E7]">
              <p className="font-semibold text-white">Anonymous Session Notice</p>
              <p className="mt-1 text-[#A1A1AA]">
                ConnectX uses anonymous authentication so you do not need an email or phone number. Signing out or clearing your local session permanently disconnects this browser from your anonymous account and makes it unrecoverable.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-sm font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="h-4 w-4 text-[#A1A1AA]" />
              Clear Local Session
            </button>

            <button
              type="button"
              onClick={() => setConfirmSignOut(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#B51226]/15 hover:bg-[#B51226] border border-[#EF233C]/30 text-sm font-semibold text-[#EF233C] hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={handleClearSession}
        loading={busy}
        title="Clear local session?"
        description="This wipes your local preferences and signs out your anonymous session. You will not be able to recover this account."
        confirmLabel="Clear Session"
      />

      <ConfirmDialog
        open={confirmSignOut}
        onClose={() => setConfirmSignOut(false)}
        onConfirm={handleSignOut}
        loading={busy}
        title="Sign out of anonymous account?"
        description="Because no recovery email or phone is attached, signing out of an anonymous account makes this profile and its group memberships unrecoverable."
        confirmLabel="Sign Out"
      />
    </AppLayout>
  );
}
