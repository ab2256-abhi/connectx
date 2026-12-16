import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  Copy,
  Edit3,
  LogOut,
  RefreshCw,
  Share2,
  Shield,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { PRESET_AVATARS, validateGroupName } from '../../lib/constants';
import { useAuth } from '../../context/AuthContext';
import {
  deleteGroup,
  leaveGroup,
  regenerateGroupInviteCode,
  removeGroupMember,
  updateGroupSettings,
} from '../../services/groupService';
import type { GroupMember, GroupWithMeta, PresenceUser } from '../../types';

interface GroupInfoPanelProps {
  group: GroupWithMeta;
  members: GroupMember[];
  onlineUsers: PresenceUser[];
  onGroupUpdated: () => Promise<void>;
}

export function GroupInfoPanel({
  group,
  members,
  onlineUsers,
  onGroupUpdated,
}: GroupInfoPanelProps) {
  const { user, addToast } = useAuth();
  const navigate = useNavigate();

  const isAdmin = group.role === 'admin';
  const onlineIds = new Set(onlineUsers.map((u) => u.user_id));

  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(group.name);
  const [editDescription, setEditDescription] = useState(group.description);
  const [editAvatar, setEditAvatar] = useState<string | null>(group.avatar_url);
  const [editAllowInvite, setEditAllowInvite] = useState(group.allow_member_invite);
  const [savingEdit, setSavingEdit] = useState(false);

  const [memberToRemove, setMemberToRemove] = useState<GroupMember | null>(null);
  const [removingMember, setRemovingMember] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleCopyCode = async () => {
    if (!group.invite_code) return;
    try {
      await navigator.clipboard.writeText(group.invite_code);
      setCopied(true);
      addToast({ type: 'success', title: 'Invitation code copied' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast({ type: 'error', title: 'Could not access clipboard' });
    }
  };

  const handleShareCode = async () => {
    if (!group.invite_code) return;
    const shareText = `Join "${group.name}" on ConnectX with invitation code: ${group.invite_code}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${group.name} on ConnectX`,
          text: shareText,
          url: window.location.origin,
        });
      } catch {
        // User dismissed native share sheet
      }
    } else {
      await handleCopyCode();
    }
  };

  const handleRegenerateCode = async () => {
    setRegenerating(true);
    try {
      await regenerateGroupInviteCode(group.id);
      await onGroupUpdated();
      setConfirmRegenerate(false);
      addToast({
        type: 'success',
        title: 'New invitation code generated',
        description: 'Previous invitation codes are now invalid.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not regenerate code',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setRegenerating(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const errMsg = validateGroupName(editName);
    if (errMsg) {
      addToast({ type: 'error', title: errMsg });
      return;
    }
    setSavingEdit(true);
    try {
      await updateGroupSettings({
        groupId: group.id,
        name: editName,
        description: editDescription,
        avatarUrl: editAvatar,
        allowMemberInvite: editAllowInvite,
      });
      await onGroupUpdated();
      setEditing(false);
      addToast({ type: 'success', title: 'Group settings updated' });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Failed to update group',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!memberToRemove) return;
    setRemovingMember(true);
    try {
      await removeGroupMember(group.id, memberToRemove.user_id);
      await onGroupUpdated();
      addToast({
        type: 'info',
        title: `${memberToRemove.profile.username} removed from group`,
      });
      setMemberToRemove(null);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not remove member',
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setRemovingMember(false);
    }
  };

  const handleLeaveGroup = async () => {
    setLeaving(true);
    try {
      await leaveGroup(group.id);
      addToast({ type: 'info', title: `Left ${group.name}` });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not leave group',
        description: err instanceof Error ? err.message : undefined,
      });
      setLeaving(false);
    }
  };

  const handleDeleteGroup = async () => {
    setDeleting(true);
    try {
      await deleteGroup(group.id);
      addToast({ type: 'info', title: `${group.name} deleted` });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not delete group',
        description: err instanceof Error ? err.message : undefined,
      });
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Identity */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Avatar src={group.avatar_url} name={group.name} size="xl" />
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-white truncate">
              {group.name}
            </h2>
            <p className="mt-1 text-xs text-[#A1A1AA] font-mono tabular-nums">
              Created {new Date(group.created_at).toLocaleDateString()} · {members.length}{' '}
              {members.length === 1 ? 'member' : 'members'}
            </p>
          </div>
        </div>

        {isAdmin && !editing && (
          <button
            type="button"
            onClick={() => {
              setEditName(group.name);
              setEditDescription(group.description);
              setEditAvatar(group.avatar_url);
              setEditAllowInvite(group.allow_member_invite);
              setEditing(true);
            }}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit
          </button>
        )}
      </div>

      {/* Description or Admin Edit Form */}
      {editing && isAdmin ? (
        <form
          onSubmit={handleSaveSettings}
          className="p-4 rounded-2xl bg-[#171717] border border-[#292929] space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Group Name
            </label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={40}
              className="w-full rounded-xl bg-[#111111] border border-[#292929] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#EF233C]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              maxLength={280}
              className="w-full rounded-xl bg-[#111111] border border-[#292929] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#EF233C] resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-2">
              Group Avatar
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setEditAvatar(null)}
                className={`h-11 px-3 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                  editAvatar === null
                    ? 'border-[#EF233C] bg-[#B51226]/20 text-white'
                    : 'border-[#292929] bg-[#111111] text-[#A1A1AA]'
                }`}
              >
                Initials
              </button>
              {PRESET_AVATARS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setEditAvatar(preset.url)}
                  className={`h-11 w-11 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                    editAvatar === preset.url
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
          <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
            <span className="text-xs text-[#E4E4E7]">
              Allow regular members to view &amp; copy invitation code
            </span>
            <input
              type="checkbox"
              checked={editAllowInvite}
              onChange={(e) => setEditAllowInvite(e.target.checked)}
              className="h-4 w-4 accent-[#EF233C] rounded cursor-pointer"
            />
          </label>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#111111] border border-[#292929] text-xs font-medium text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#B51226] hover:bg-[#EF233C] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      ) : (
        <div className="p-4 rounded-2xl bg-[#171717] border border-[#292929]">
          <p className="text-xs font-medium text-[#A1A1AA]">About this group</p>
          <p className="mt-1.5 text-sm text-[#E4E4E7] leading-relaxed">
            {group.description || 'No description provided for this group.'}
          </p>
        </div>
      )}

      {/* Invitation Code */}
      <div className="p-4 rounded-2xl bg-[#171717] border border-[#292929]">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-[#A1A1AA]">Invitation Code</p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setConfirmRegenerate(true)}
              className="inline-flex items-center gap-1 text-xs text-[#EF233C] hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              Regenerate
            </button>
          )}
        </div>

        {group.invite_code ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-2xl font-semibold tracking-[0.22em] text-white">
              {group.invite_code}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#202020] hover:bg-[#292929] border border-[#292929] text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#22C55E]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleShareCode}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#B51226]/20 hover:bg-[#B51226] border border-[#B51226]/40 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#71717A]">
            Only group administrators can view and share this group&apos;s invitation code.
          </p>
        )}
      </div>

      {/* Member List */}
      <div className="p-4 rounded-2xl bg-[#171717] border border-[#292929]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#EF233C]" />
            <h3 className="text-sm font-semibold text-white">
              Members ({members.length})
            </h3>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#22C55E]">
            {onlineUsers.length} online
          </span>
        </div>

        <div className="divide-y divide-[#292929]/70">
          {members.map((member) => {
            const isSelf = member.user_id === user?.id;
            const isOnline = isSelf || onlineIds.has(member.user_id);
            const isMemberOwner = member.user_id === group.owner_id;

            return (
              <div
                key={member.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    src={member.profile.avatar_url}
                    name={member.profile.username}
                    size="sm"
                    isOnline={isOnline}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-white truncate">
                        {member.profile.username}
                      </span>
                      {isSelf && (
                        <span className="text-xs text-[#A1A1AA]">(You)</span>
                      )}
                    </div>
                    <p className="text-xs text-[#A1A1AA]">
                      {member.role === 'admin' ? (
                        <span className="inline-flex items-center gap-1 text-[#EF233C]">
                          <Shield className="h-3 w-3" />
                          {isMemberOwner ? 'Owner · Admin' : 'Admin'}
                        </span>
                      ) : (
                        'Member'
                      )}
                      <span aria-hidden="true"> · </span>
                      <span className={isOnline ? 'text-[#22C55E]' : 'text-[#71717A]'}>
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </p>
                  </div>
                </div>

                {isAdmin && !isSelf && !isMemberOwner && (
                  <button
                    type="button"
                    onClick={() => setMemberToRemove(member)}
                    title={`Remove ${member.profile.username}`}
                    aria-label={`Remove ${member.profile.username}`}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#A1A1AA] hover:text-[#EF233C] hover:bg-[#B51226]/10 transition-colors cursor-pointer"
                  >
                    <UserMinus className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-2.5 pt-2">
        <button
          type="button"
          onClick={() => setConfirmLeave(true)}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#292929] text-sm font-medium text-[#E4E4E7] hover:text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Leave Group
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#B51226]/15 hover:bg-[#B51226] border border-[#EF233C]/30 text-sm font-semibold text-[#EF233C] hover:text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            Delete Group
          </button>
        )}
      </div>

      {/* Dialogs */}
      <ConfirmDialog
        open={confirmRegenerate}
        onClose={() => setConfirmRegenerate(false)}
        onConfirm={handleRegenerateCode}
        loading={regenerating}
        title="Regenerate invitation code?"
        description="The current invitation code will immediately stop working. Existing members stay in the group."
        confirmLabel="Regenerate Code"
      />

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleRemoveMember}
        loading={removingMember}
        title={`Remove ${memberToRemove?.profile.username}?`}
        description="They will immediately lose access to this group and its message history unless re-invited with a valid code."
        confirmLabel="Remove Member"
      />

      <ConfirmDialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={handleLeaveGroup}
        loading={leaving}
        title={`Leave ${group.name}?`}
        description={
          members.length <= 1
            ? 'You are the last member in this group. Leaving will permanently delete the group and its messages.'
            : 'You will no longer receive messages from this group unless you rejoin with an invitation code.'
        }
        confirmLabel="Leave Group"
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDeleteGroup}
        loading={deleting}
        title={`Delete ${group.name}?`}
        description="This permanently deletes the group, all memberships, and the entire message history for everyone. This cannot be undone."
        confirmLabel="Delete Permanently"
      />
    </div>
  );
}
