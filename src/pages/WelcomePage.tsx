import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, Lock, MessageSquare, Users } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { PRESET_AVATARS, validateUsernameFormat } from '../lib/constants';
import { checkUsernameAvailability, ensureAnonymousSession } from '../services/authService';
import { mapSupabaseError } from '../lib/supabase';

export function WelcomePage() {
  const { user, profile, loading, isConfigured, completeOnboarding, addToast } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState<string>(PRESET_AVATARS[0].url);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [availabilityStatus, setAvailabilityStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken'
  >('idle');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user && profile) {
      navigate('/dashboard', { replace: true });
    }
  }, [loading, user, profile, navigate]);

  // Debounced availability check once format is valid and Supabase is configured
  useEffect(() => {
    const clean = username.trim();
    const formatErr = validateUsernameFormat(clean);
    if (!clean) {
      setValidationError(null);
      setAvailabilityStatus('idle');
      return;
    }
    if (formatErr) {
      setValidationError(formatErr);
      setAvailabilityStatus('idle');
      return;
    }

    setValidationError(null);
    if (!isConfigured) {
      setAvailabilityStatus('idle');
      return;
    }

    let cancelled = false;
    setAvailabilityStatus('checking');
    const timer = window.setTimeout(async () => {
      try {
        await ensureAnonymousSession();
        const ok = await checkUsernameAvailability(clean);
        if (!cancelled) {
          setAvailabilityStatus(ok ? 'available' : 'taken');
          if (!ok) {
            setValidationError('That username is already taken. Try another.');
          }
        }
      } catch {
        if (!cancelled) setAvailabilityStatus('idle');
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, isConfigured]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const formatErr = validateUsernameFormat(username);
    if (formatErr) {
      setValidationError(formatErr);
      return;
    }

    if (!isConfigured) {
      addToast({
        type: 'error',
        title: 'Supabase configuration required',
        description: 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment first.',
      });
      return;
    }

    setSubmitting(true);
    setValidationError(null);
    try {
      await completeOnboarding(username, selectedAvatar);
      addToast({
        type: 'success',
        title: `Welcome to ConnectX, ${username.trim()}`,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = mapSupabaseError(err, 'Could not create your profile.');
      setValidationError(msg);
      addToast({ type: 'error', title: 'Onboarding failed', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] bg-[#090909] text-white flex flex-col justify-between overflow-hidden">
      {/* Subtle animated crimson ambient backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <motion.div
          animate={{
            scale: [1, 1.08, 1],
            opacity: [0.22, 0.34, 0.22],
          }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-48 left-1/2 -translate-x-1/2 h-[540px] w-[760px] rounded-full bg-radial from-[#B51226]/35 via-[#7D0A18]/12 to-transparent blur-3xl"
        />
        <motion.div
          animate={{
            scale: [1.05, 0.96, 1.05],
            opacity: [0.14, 0.22, 0.14],
          }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-56 -right-32 h-[420px] w-[420px] rounded-full bg-radial from-[#EF233C]/25 to-transparent blur-3xl"
        />
      </div>

      {/* Top minimal bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 py-6 flex items-center justify-between">
        <BrandLogo size="md" />
        <span className="text-xs text-[#A1A1AA]">Instant Group Messaging</span>
      </header>

      {/* Main Split Stage */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-6 py-8 lg:py-12 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 space-y-6"
        >
          <p className="text-sm font-medium text-[#EF233C]">Connect without boundaries.</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08]">
            Private group rooms, live in seconds.
          </h1>
          <p className="text-base text-[#A1A1AA] leading-relaxed max-w-xl">
            Pick a username to start. Create invite-only rooms with cryptographic 6-character codes, see who is online in real time, and message without phone numbers or email sign-ups.
          </p>

          <div className="pt-2 grid sm:grid-cols-3 gap-4 border-t border-[#292929]">
            <div className="pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <MessageSquare className="h-4 w-4 text-[#EF233C]" />
                Real-Time Sync
              </div>
              <p className="mt-1 text-xs text-[#A1A1AA] leading-relaxed">
                Instant delivery, live typing signals, and persistent history.
              </p>
            </div>
            <div className="pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Users className="h-4 w-4 text-[#EF233C]" />
                Invite Rooms
              </div>
              <p className="mt-1 text-xs text-[#A1A1AA] leading-relaxed">
                Unique 6-character codes keep every conversation private.
              </p>
            </div>
            <div className="pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Lock className="h-4 w-4 text-[#EF233C]" />
                Zero Friction
              </div>
              <p className="mt-1 text-xs text-[#A1A1AA] leading-relaxed">
                Anonymous session persistence with database-enforced access.
              </p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6"
        >
          <div className="max-w-md mx-auto lg:ml-auto lg:mr-0 rounded-2xl bg-[#111111]/90 backdrop-blur-xl border border-[#292929] p-6 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
            <h2 className="font-display text-xl font-semibold text-white">
              Choose your identity
            </h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              No email or phone number required.
            </p>

            {!isConfigured && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#B51226]/15 border border-[#EF233C]/40 flex items-start gap-3">
                <AlertTriangle className="h-4 w-4 text-[#EF233C] shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-[#E4E4E7]">
                  <p className="font-semibold text-white">Supabase environment variables missing</p>
                  <p className="mt-1 text-[#A1A1AA]">
                    Configure <code className="font-mono text-white">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-mono text-white">VITE_SUPABASE_ANON_KEY</code>, enable Anonymous Auth, and run{' '}
                    <code className="font-mono text-white">supabase/migrations/001_initial_schema.sql</code>.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="username-input" className="text-xs font-medium text-[#E4E4E7]">
                    Username
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
                    {username.trim().length}/20
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="username-input"
                    type="text"
                    autoFocus
                    autoComplete="username"
                    maxLength={20}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. abhinav_dev"
                    className={`w-full rounded-xl bg-[#171717] border px-4 py-3 pr-10 text-sm text-white placeholder:text-[#71717A] focus:outline-none transition-colors ${
                      validationError
                        ? 'border-[#EF233C]'
                        : availabilityStatus === 'available'
                          ? 'border-[#22C55E]'
                          : 'border-[#292929] focus:border-[#EF233C]'
                    }`}
                  />
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                    {availabilityStatus === 'checking' && (
                      <Loader2 className="h-4 w-4 text-[#A1A1AA] animate-spin" />
                    )}
                    {availabilityStatus === 'available' && !validationError && (
                      <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                    )}
                  </div>
                </div>
                {validationError ? (
                  <p className="mt-2 text-xs text-[#EF233C]">{validationError}</p>
                ) : (
                  <p className="mt-2 text-xs text-[#71717A]">
                    3–20 characters. Letters, numbers, and underscores only.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#E4E4E7] mb-2.5">
                  Select an avatar
                </label>
                <div className="grid grid-cols-4 gap-2.5">
                  {PRESET_AVATARS.map((avatar) => {
                    const active = selectedAvatar === avatar.url;
                    return (
                      <button
                        key={avatar.id}
                        type="button"
                        onClick={() => setSelectedAvatar(avatar.url)}
                        title={avatar.label}
                        className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                          active
                            ? 'border-[#EF233C] shadow-[0_0_16px_rgba(239,35,60,0.35)] scale-[1.03]'
                            : 'border-[#292929] opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={avatar.url}
                          alt={avatar.label}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || loading}
                className="w-full min-h-[46px] px-5 py-3 rounded-xl bg-[#B51226] hover:bg-[#EF233C] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all shadow-[0_0_28px_rgba(181,18,38,0.35)] cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Establishing session...
                  </>
                ) : (
                  <>
                    Continue to ConnectX
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </motion.div>
      </main>

      <footer className="relative z-10 max-w-6xl w-full mx-auto px-6 py-5 text-xs text-[#71717A] flex flex-wrap items-center justify-between gap-2">
        <span>CONNECTX · Connect without boundaries.</span>
        <span>Protected by PostgreSQL Row Level Security</span>
      </footer>
    </div>
  );
}
