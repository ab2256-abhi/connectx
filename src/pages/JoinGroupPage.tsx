import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, KeyRound, Loader2 } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useGroups } from '../context/GroupsContext';
import { joinGroupByCode } from '../services/groupService';

export function JoinGroupPage() {
  const { addToast } = useAuth();
  const { reloadGroups } = useGroups();
  const navigate = useNavigate();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    setCode(cleaned);
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) {
      setError('Invalid invitation code. Enter a 6-character code (e.g. CX729K).');
      return;
    }

    setJoining(true);
    setError(null);
    try {
      const joined = await joinGroupByCode(code);
      await reloadGroups();
      addToast({
        type: 'success',
        title: `Joined ${joined.name}`,
      });
      navigate(`/groups/${joined.id}`, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not join group.';
      setError(msg);
    } finally {
      setJoining(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-8">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="rounded-2xl bg-[#111111] border border-[#292929] p-6 sm:p-8"
        >
          <div className="h-11 w-11 rounded-xl bg-[#B51226]/15 border border-[#EF233C]/30 flex items-center justify-center text-[#EF233C]">
            <KeyRound className="h-5 w-5" />
          </div>

          <h1 className="mt-4 font-display text-2xl font-bold text-white">Join a Group</h1>
          <p className="mt-1.5 text-sm text-[#A1A1AA]">
            Enter the 6-character invitation code shared by the group creator or member.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label htmlFor="invite-code" className="block text-xs font-medium text-[#E4E4E7] mb-2">
                Invitation Code
              </label>
              <input
                id="invite-code"
                type="text"
                autoFocus
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={6}
                value={code}
                onChange={handleCodeChange}
                placeholder="CX729K"
                className="w-full rounded-xl bg-[#171717] border border-[#292929] px-4 py-4 text-center font-mono text-2xl font-bold tracking-[0.35em] text-white placeholder:text-[#3F3F46] focus:outline-none focus:border-[#EF233C] transition-colors"
              />
              {error ? (
                <p className="mt-2.5 text-xs text-[#EF233C]">{error}</p>
              ) : (
                <p className="mt-2.5 text-xs text-[#71717A]">
                  Codes are 6 uppercase letters and numbers. Private groups cannot be browsed without a valid code.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={joining || code.length < 6}
              className="w-full min-h-[46px] px-6 py-3 rounded-xl bg-[#B51226] hover:bg-[#EF233C] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all shadow-[0_0_24px_rgba(181,18,38,0.35)] cursor-pointer"
            >
              {joining ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Validating code...
                </>
              ) : (
                <>
                  Join Group
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    </AppLayout>
  );
}
