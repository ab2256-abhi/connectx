import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2, Save } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { Avatar } from '../components/ui/Avatar';
import { useAuth } from '../context/AuthContext';
import { PRESET_AVATARS, validateUsernameFormat } from '../lib/constants';
import { checkUsernameAvailability, createOrUpdateProfile } from '../services/authService';

export function ProfilePage() {
  const { user, profile, refreshProfile, addToast } = useAuth();
  const [username, setUsername] = useState(profile?.username || '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    profile?.avatar_url || PRESET_AVATARS[0].url
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;

    const clean = username.trim();
    const formatErr = validateUsernameFormat(clean);
    if (formatErr) {
      setError(formatErr);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (clean.toLowerCase() !== profile.username.toLowerCase()) {
        const available = await checkUsernameAvailability(clean);
        if (!available) {
          setError('That username is already taken.');
          setSaving(false);
          return;
        }
      }

      await createOrUpdateProfile(user.id, clean, avatarUrl);
      await refreshProfile();
      addToast({ type: 'success', title: 'Profile updated' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update profile.';
      setError(msg);
      addToast({ type: 'error', title: 'Update failed', description: msg });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-8">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>

        <div className="rounded-2xl bg-[#111111] border border-[#292929] p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-4">
            <Avatar
              src={avatarUrl}
              name={username || profile?.username || 'User'}
              size="xl"
              isOnline
            />
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold text-white truncate">
                {profile?.username}
              </h1>
              <p className="mt-1 text-xs text-[#A1A1AA] font-mono tabular-nums">
                Joined {profile ? new Date(profile.created_at).toLocaleDateString() : '—'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-5 pt-4 border-t border-[#292929]">
            <div>
              <label htmlFor="profile-username" className="block text-xs font-medium text-[#E4E4E7] mb-2">
                Display Username
              </label>
              <input
                id="profile-username"
                type="text"
                maxLength={20}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full rounded-xl bg-[#171717] border border-[#292929] px-4 py-3 text-sm text-white focus:outline-none focus:border-[#EF233C] transition-colors"
              />
              {error ? (
                <p className="mt-2 text-xs text-[#EF233C]">{error}</p>
              ) : (
                <p className="mt-2 text-xs text-[#71717A]">
                  3–20 characters. Letters, numbers, and underscores only.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#E4E4E7] mb-2.5">
                Profile Avatar
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAvatarUrl(null)}
                  className={`h-14 px-4 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                    avatarUrl === null
                      ? 'border-[#EF233C] bg-[#B51226]/20 text-white'
                      : 'border-[#292929] bg-[#171717] text-[#A1A1AA]'
                  }`}
                >
                  Initials
                </button>
                {PRESET_AVATARS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAvatarUrl(preset.url)}
                    className={`h-14 w-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                      avatarUrl === preset.url
                        ? 'border-[#EF233C] scale-105'
                        : 'border-[#292929] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#171717] border border-[#292929] space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#22C55E]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Anonymous Persistent Session Active
              </div>
              <p className="text-xs font-mono text-[#71717A] break-all">
                User ID: {user?.id}
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#B51226] hover:bg-[#EF233C] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Profile
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
