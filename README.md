# ConnectX — Real-Time Group Messaging Platform

**Tagline:** Connect without boundaries.

ConnectX is a full-stack real-time group messaging application built with React, TypeScript, Vite, Tailwind CSS, Framer Motion, React Router, and Supabase (Anonymous Authentication, PostgreSQL, Row Level Security, Trusted RPC Functions, Realtime Postgres Changes, Presence, and Broadcast).

---

## 1. Create a Supabase Project

1. Sign in to [Supabase](https://supabase.com) and click **New Project**.
2. Choose your organization, set a project name (e.g., `connectx-prod`), choose a region close to your users, and create a strong database password.
3. Wait for the PostgreSQL database to finish provisioning.

---

## 2. Enable Anonymous Authentication

ConnectX establishes persistent user identities without requiring a phone number or email address:

1. Open your Supabase project dashboard.
2. Navigate to **Authentication → Providers** (or **Authentication → Sign In / Providers**).
3. Scroll to **Anonymous Sign-Ins** and toggle **Allow anonymous sign-ins** to **ON**.
4. Save changes.

---

## 3. Run the SQL Setup & Migrations

1. Open **SQL Editor** in your Supabase project dashboard.
2. Copy the entire contents of `supabase/migrations/001_initial_schema.sql`.
3. Paste into a new query and click **Run**.

This script creates:
- Tables: `profiles`, `groups`, `group_invite_codes`, `group_members`, `messages`, `notifications`
- Indexes, foreign keys, cascades, and check constraints (username rules, reserved username blocklist, message length bounds, HTTPS/preset avatar validation)
- Triggers for `groups.updated_at`, server-side message rate limiting (max 20 messages / 10 seconds), and automatic member notifications
- `SECURITY DEFINER` RPC functions (`check_username_available`, `create_group`, `join_group_by_code`, `regenerate_invite_code`, `update_group_settings`, `remove_group_member`, `leave_group`, `delete_group`, `search_my_messages`)

---

## 4. Database Security Policies (RLS)

All tables have Row Level Security enabled in `001_initial_schema.sql`:
- **Profiles**: Users can only read/write their own profile or read public username/avatar details of co-members in shared groups.
- **Groups**: Non-members cannot list or enumerate private groups. Direct `INSERT` is blocked; creation goes exclusively through `create_group()` which generates a cryptographically random 6-character code using `gen_random_bytes` and stores its SHA-256 hash.
- **Group Members**: Direct `INSERT` is blocked; joining is strictly validated via `join_group_by_code()`.
- **Messages**: Only active members of a group can read or insert messages, and `sender_id` must equal `auth.uid()`.
- **Admin Operations**: Renaming, editing descriptions/avatars, regenerating codes, removing members, and deleting groups are verified server-side via `is_group_admin(group_id, auth.uid())`.

Never place your Supabase `service_role` key in frontend code or `.env` variables prefixed with `VITE_`.

---

## 5. Verify Realtime Configuration

`001_initial_schema.sql` automatically adds `messages`, `groups`, `group_members`, and `notifications` to the `supabase_realtime` publication and sets `REPLICA IDENTITY FULL`.

To confirm in the Supabase Dashboard:
1. Go to **Database → Replication**.
2. Click **0 tables / N tables** under `supabase_realtime` and verify `messages`, `groups`, `group_members`, and `notifications` are enabled.

---

## 6. Configure Environment Variables

Create a `.env` file locally (copy `.env.example`) using values from **Project Settings → API**:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

---

## 7. Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## 8. Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Go to [Vercel](https://vercel.com) → **Add New Project** and import your repository.
3. Framework Preset: **Vite** (Build Command: `npm run build`, Output Directory: `dist`).
4. Add Environment Variables in Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Click **Deploy**. `vercel.json` handles SPA routing rewrites automatically.

---

## 9. Testing the Deployed Application

1. Open your deployed URL in **Browser Window A** (normal profile) and enter a username (e.g. `alex_dev`).
2. Create a group (e.g. `Launch Room`) and copy the generated 6-character invitation code.
3. Open your deployed URL in **Browser Window B** (incognito / private window) and enter a second username (e.g. `maya_ops`).
4. Click **Join with Code**, enter the 6-character code, and verify immediate entry into the group chat.
5. Verify:
   - Live online count updates to `2 online` in both windows.
   - Typing in Window A displays `"alex_dev is typing..."` in Window B.
   - Sending a message in Window A appears instantly in Window B without refreshing.
   - Refreshing either window preserves the anonymous session and full message history.
   - Attempting to visit a non-member group URL or run admin-only actions as a regular member is blocked by RLS.
