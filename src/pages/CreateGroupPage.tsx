import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Copy, Loader2, Share2, Sparkles } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useGroups } from '../context/GroupsContext';
import { PRESET_AVATARS, validateGroupName } from '../lib/constants';
import { createGroup, type CreateGroupResult } from '../services/groupService';

export function CreateGroupPage() {
  const { addToast } = useAuth();
  const { reloadGroups } = useGroups();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(PRESET_AVATARS[0].url);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [createdGroup, setCreatedGroup] = useState<CreateGroupResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameErr = validateGroupName(name);
    if (nameErr) {
      setError(nameErr);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await createGroup({ name, description, avatarUrl });
      await reloadGroups();
      setCreatedGroup(result);
      addToast({
        type: 'success',
        title: `Group "${result.name}" created`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not create group.';
      setError(msg);
      addToast({ type: 'error', title: 'Group creation failed', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!createdGroup) return;
    try {
      await navigator.clipboard.writeText(createdGroup.invite_code);
      setCopied(true);
      addToast({ type: 'success', title: 'Invitation code copied' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast({ type: 'error', title: 'Could not copy code' });
    }
  };

  const handleShare = async () => {
    if (!createdGroup) return;
    const text = `Join "${createdGroup.name}" on ConnectX using invitation code: ${createdGroup.invite_code}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${createdGroup.name} on ConnectX`,
          text,
          url: window.location.origin,
        });
      } catch {
        // User canceled share
      }
    } else {
      await handleCopy();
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

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="rounded-2xl bg-[#111111] border border-[#292929] p-6 sm:p-8"
        >
          {!createdGroup ? (
            <>
              <h1 className="font-display text-2xl font-bold text-white">Create a Group</h1>
              <p className="mt-1.5 text-sm text-[#A1A1AA]">
                Launch a private real-time room. A cryptographically random 6-character invitation code will be generated on the server.
              </p>

              <form onSubmit={handleCreate} className="mt-6 space-y-5">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="group-name" className="text-xs font-medium text-[#E4E4E7]">
                      Group Name
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
                      {name.trim().length}/40
                    </span>
                  </div>
                  <input
                    id="group-name"
                    type="text"
                    autoFocus
                    maxLength={40}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Core Engineering"
                    className="w-full rounded-xl bg-[#171717] border border-[#292929] px-4 py-3 text-sm text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#EF233C] transition-colors"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="group-desc" className="text-xs font-medium text-[#E4E4E7]">
                      Description <span className="text-[#71717A]">(Optional)</span>
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-[#71717A]">
                      {description.length}/280
                    </span>
                  </div>
                  <textarea
                    id="group-desc"
                    rows={3}
                    maxLength={280}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What is this group about?"
                    className="w-full rounded-xl bg-[#171717] border border-[#292929] px-4 py-3 text-sm text-white placeholder:text-[#71717A] focus:outline-none focus:border-[#EF233C] transition-colors resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#E4E4E7] mb-2.5">
                    Group Avatar <span className="text-[#71717A]">(Optional)</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setAvatarUrl(null)}
                      className={`h-14 px-4 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                        avatarUrl === null
                          ? 'border-[#EF233C] bg-[#B51226]/20 text-white'
                          : 'border-[#292929] bg-[#171717] text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      Initials
                    </button>
                    {PRESET_AVATARS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setAvatarUrl(preset.url)}
                        title={preset.label}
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

                {error && <p className="text-xs text-[#EF233C]">{error}</p>}

                <div className="pt-2 flex items-center justify-end gap-3">
                  <Link
                    to="/dashboard"
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-sm font-medium text-[#A1A1AA] hover:text-white inline-flex items-center"
                  >
                    Cancel
                  </Link>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#B51226] hover:bg-[#EF233C] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 transition-all shadow-[0_0_24px_rgba(181,18,38,0.35)] cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      'Create Group'
                    )}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="text-center py-4 space-y-6">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-[#22C55E]/15 border border-[#22C55E]/30 flex items-center justify-center text-[#22C55E]">
                <Sparkles className="h-6 w-6" />
              </div>

              <div>
                <h1 className="font-display text-2xl font-bold text-white">
                  {createdGroup.name}
                </h1>
                <p className="mt-2 text-sm text-[#A1A1AA]">
                  Your group is ready. Share this code with your friends.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#171717] border border-[#292929]">
                <p className="text-xs font-medium text-[#A1A1AA]">Group Invitation Code</p>
                <p className="mt-3 font-mono text-4xl font-bold tracking-[0.25em] text-white select-all">
                  {createdGroup.invite_code}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#202020] hover:bg-[#292929] border border-[#292929] text-sm font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-[#22C55E]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copied ? 'Copied Code' : 'Copy Code'}
                  </button>
                  <button
                    type="button"
                    onClick={handleShare}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-sm font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Share2 className="h-4 w-4 text-[#EF233C]" />
                    Share Invite
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate(`/groups/${createdGroup.id}`)}
                className="w-full min-h-[46px] px-6 py-3 rounded-xl bg-[#B51226] hover:bg-[#EF233C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all shadow-[0_0_24px_rgba(181,18,38,0.35)] cursor-pointer"
              >
                Open Group Chat
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AppLayout>
  );
}
