export interface AvatarPreset {
  id: string;
  label: string;
  url: string;
}

export const PRESET_AVATARS: AvatarPreset[] = [
  {
    id: 'crimson-prism',
    label: 'Crimson Prism',
    url: '/src/assets/images/avatar_crimson_prism_1797430262630.jpg',
  },
  {
    id: 'obsidian-orbit',
    label: 'Obsidian Orbit',
    url: '/src/assets/images/avatar_obsidian_orbit_1797430264123.jpg',
  },
  {
    id: 'ruby-monolith',
    label: 'Ruby Monolith',
    url: '/src/assets/images/avatar_ruby_monolith_1797430266236.jpg',
  },
  {
    id: 'scarlet-wave',
    label: 'Scarlet Wave',
    url: '/src/assets/images/avatar_scarlet_wave_1797430263232.jpg',
  },
];

export const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'support',
  'connectx',
  'moderator',
  'mod',
  'staff',
  'official',
  'security',
  'help',
  'null',
  'undefined',
]);

export const QUICK_EMOJIS = [
  '🔥', '⚡', '🚀', '👋', '👍', '❤️', '😂', '🙌',
  '👀', '💯', '🎯', '✅', '🙏', '😎', '🤔', '🎉',
];

export const MAX_MESSAGE_LENGTH = 2000;

export function validateUsernameFormat(raw: string): string | null {
  const value = raw.trim();
  if (!value) return 'Username is required.';
  if (value.length < 3 || value.length > 20) {
    return 'Username must be between 3 and 20 characters.';
  }
  if (!/^[A-Za-z0-9_]+$/.test(value)) {
    return 'Use only letters, numbers, and underscores.';
  }
  if (RESERVED_USERNAMES.has(value.toLowerCase())) {
    return 'This username is reserved. Please choose another.';
  }
  return null;
}

export function validateGroupName(raw: string): string | null {
  const value = raw.trim();
  if (!value) return 'Group name is required.';
  if (value.length < 3 || value.length > 40) {
    return 'Group name must be between 3 and 40 characters.';
  }
  return null;
}

export function isSafeAvatarUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function playNotificationChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
    setTimeout(() => {
      ctx.close().catch(() => undefined);
    }, 300);
  } catch {
    // Ignore audio context restrictions before user interaction
  }
}

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatMessageTime(isoDate: string): string {
  return new Date(isoDate).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateSeparator(isoDate: string): string {
  const date = new Date(isoDate);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  });
}
