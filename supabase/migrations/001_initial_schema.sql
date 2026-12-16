-- ============================================================================
-- CONNECTX — COMPLETE SUPABASE POSTGRESQL SCHEMA, RLS & RPC MIGRATION
-- ============================================================================
-- Run this script in your Supabase Project -> SQL Editor.
-- Prerequisites: Enable Anonymous Sign-Ins under Authentication -> Providers.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  avatar_url TEXT,
  last_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT profiles_username_length CHECK (char_length(username) BETWEEN 3 AND 20),
  CONSTRAINT profiles_username_format CHECK (username ~ '^[A-Za-z0-9_]{3,20}$'),
  CONSTRAINT profiles_username_reserved CHECK (
    lower(username) NOT IN (
      'admin', 'administrator', 'root', 'system', 'support', 'connectx',
      'moderator', 'mod', 'staff', 'official', 'security', 'help', 'null', 'undefined'
    )
  ),
  CONSTRAINT profiles_avatar_url_safe CHECK (
    avatar_url IS NULL
    OR avatar_url LIKE '/src/assets/images/%'
    OR avatar_url ~* '^https://[^\s]+$'
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx
  ON public.profiles (lower(username));

CREATE TABLE IF NOT EXISTS public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  invite_code_hash TEXT NOT NULL UNIQUE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  max_members INTEGER NOT NULL DEFAULT 100 CHECK (max_members BETWEEN 2 AND 500),
  allow_member_invite BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT groups_name_length CHECK (char_length(trim(name)) BETWEEN 3 AND 40),
  CONSTRAINT groups_description_length CHECK (char_length(description) <= 280),
  CONSTRAINT groups_avatar_url_safe CHECK (
    avatar_url IS NULL
    OR avatar_url LIKE '/src/assets/images/%'
    OR avatar_url ~* '^https://[^\s]+$'
  )
);

CREATE INDEX IF NOT EXISTS groups_owner_id_idx ON public.groups (owner_id);
CREATE INDEX IF NOT EXISTS groups_updated_at_idx ON public.groups (updated_at DESC);

-- Stores the displayable active invite code strictly separated from public lookup,
-- accessible only to authorized group members / admins via RLS.
CREATE TABLE IF NOT EXISTS public.group_invite_codes (
  group_id UUID PRIMARY KEY REFERENCES public.groups(id) ON DELETE CASCADE,
  code TEXT NOT NULL CHECK (code ~ '^[A-Z0-9]{6}$'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT group_members_unique UNIQUE (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS group_members_user_id_idx ON public.group_members (user_id);
CREATE INDEX IF NOT EXISTS group_members_group_id_idx ON public.group_members (group_id);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  edited_at TIMESTAMPTZ,
  CONSTRAINT messages_content_length CHECK (
    char_length(trim(content)) >= 1 AND char_length(content) <= 2000
  )
);

CREATE INDEX IF NOT EXISTS messages_group_created_idx
  ON public.messages (group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_sender_idx
  ON public.messages (sender_id);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT notifications_user_message_unique UNIQUE (user_id, message_id)
);

CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
  ON public.notifications (user_id, is_read, created_at DESC);

-- ----------------------------------------------------------------------------
-- 2. HELPER FUNCTIONS (SECURITY DEFINER TO PREVENT RLS RECURSION)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_group_member(
  p_group_id UUID,
  p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members gm
    WHERE gm.group_id = p_group_id
      AND gm.user_id = p_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_admin(
  p_group_id UUID,
  p_user_id UUID DEFAULT auth.uid()
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members gm
    WHERE gm.group_id = p_group_id
      AND gm.user_id = p_user_id
      AND gm.role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.hash_invite_code(p_code TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, extensions
AS $$
  SELECT encode(digest(upper(trim(p_code)), 'sha256'), 'hex');
$$;

CREATE OR REPLACE FUNCTION public.generate_secure_invite_code()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_alphabet CONSTANT TEXT := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_alphabet_len CONSTANT INTEGER := 31;
  v_bytes BYTEA;
  v_code TEXT := '';
  v_idx INTEGER;
BEGIN
  v_bytes := gen_random_bytes(6);
  FOR i IN 0..5 LOOP
    v_idx := (get_byte(v_bytes, i) % v_alphabet_len) + 1;
    v_code := v_code || substr(v_alphabet, v_idx, 1);
  END LOOP;
  RETURN v_code;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. TRIGGERS (UPDATED_AT, MESSAGE RATE LIMITING, AUTO NOTIFICATIONS)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.touch_group_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.groups
  SET updated_at = now()
  WHERE id = NEW.group_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_touch_group ON public.messages;
CREATE TRIGGER trg_messages_touch_group
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_group_updated_at();

CREATE OR REPLACE FUNCTION public.enforce_message_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent_count INTEGER;
BEGIN
  -- Trim trailing/leading control whitespace while preserving intentional newlines
  NEW.content := btrim(NEW.content);
  IF char_length(NEW.content) < 1 OR char_length(NEW.content) > 2000 THEN
    RAISE EXCEPTION 'MESSAGE_LENGTH_INVALID';
  END IF;

  SELECT count(*)
  INTO v_recent_count
  FROM public.messages m
  WHERE m.sender_id = NEW.sender_id
    AND m.created_at > now() - interval '10 seconds';

  IF v_recent_count >= 20 THEN
    RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_rate_limit ON public.messages;
CREATE TRIGGER trg_messages_rate_limit
  BEFORE INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_message_rate_limit();

CREATE OR REPLACE FUNCTION public.create_message_notifications()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, group_id, message_id)
  SELECT gm.user_id, NEW.group_id, NEW.id
  FROM public.group_members gm
  WHERE gm.group_id = NEW.group_id
    AND gm.user_id <> NEW.sender_id
  ON CONFLICT (user_id, message_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_create_notifications ON public.messages;
CREATE TRIGGER trg_messages_create_notifications
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.create_message_notifications();

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS "profiles_select_own_or_comember" ON public.profiles;
CREATE POLICY "profiles_select_own_or_comember"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = id
    OR EXISTS (
      SELECT 1
      FROM public.group_members gm1
      JOIN public.group_members gm2 ON gm1.group_id = gm2.group_id
      WHERE gm1.user_id = auth.uid()
        AND gm2.user_id = profiles.id
    )
  );

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- GROUPS
DROP POLICY IF EXISTS "groups_select_members_only" ON public.groups;
CREATE POLICY "groups_select_members_only"
  ON public.groups
  FOR SELECT
  TO authenticated
  USING (public.is_group_member(id, auth.uid()));

DROP POLICY IF EXISTS "groups_insert_via_rpc_only" ON public.groups;
CREATE POLICY "groups_insert_via_rpc_only"
  ON public.groups
  FOR INSERT
  TO authenticated
  WITH CHECK (FALSE);

DROP POLICY IF EXISTS "groups_update_admins_only" ON public.groups;
CREATE POLICY "groups_update_admins_only"
  ON public.groups
  FOR UPDATE
  TO authenticated
  USING (public.is_group_admin(id, auth.uid()))
  WITH CHECK (public.is_group_admin(id, auth.uid()));

DROP POLICY IF EXISTS "groups_delete_admins_only" ON public.groups;
CREATE POLICY "groups_delete_admins_only"
  ON public.groups
  FOR DELETE
  TO authenticated
  USING (public.is_group_admin(id, auth.uid()));

-- GROUP INVITE CODES
DROP POLICY IF EXISTS "group_invite_codes_select_permitted" ON public.group_invite_codes;
CREATE POLICY "group_invite_codes_select_permitted"
  ON public.group_invite_codes
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.group_members gm
      JOIN public.groups g ON g.id = gm.group_id
      WHERE gm.group_id = group_invite_codes.group_id
        AND gm.user_id = auth.uid()
        AND (gm.role = 'admin' OR g.allow_member_invite = TRUE)
    )
  );

-- GROUP MEMBERS
DROP POLICY IF EXISTS "group_members_select_members_only" ON public.group_members;
CREATE POLICY "group_members_select_members_only"
  ON public.group_members
  FOR SELECT
  TO authenticated
  USING (public.is_group_member(group_id, auth.uid()));

DROP POLICY IF EXISTS "group_members_insert_via_rpc_only" ON public.group_members;
CREATE POLICY "group_members_insert_via_rpc_only"
  ON public.group_members
  FOR INSERT
  TO authenticated
  WITH CHECK (FALSE);

DROP POLICY IF EXISTS "group_members_delete_self_or_admin" ON public.group_members;
CREATE POLICY "group_members_delete_self_or_admin"
  ON public.group_members
  FOR DELETE
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_group_admin(group_id, auth.uid())
  );

-- MESSAGES
DROP POLICY IF EXISTS "messages_select_members_only" ON public.messages;
CREATE POLICY "messages_select_members_only"
  ON public.messages
  FOR SELECT
  TO authenticated
  USING (public.is_group_member(group_id, auth.uid()));

DROP POLICY IF EXISTS "messages_insert_members_only" ON public.messages;
CREATE POLICY "messages_insert_members_only"
  ON public.messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND public.is_group_member(group_id, auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.groups g
      WHERE g.id = group_id AND g.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "messages_update_sender_only" ON public.messages;
CREATE POLICY "messages_update_sender_only"
  ON public.messages
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = sender_id AND public.is_group_member(group_id, auth.uid()))
  WITH CHECK (auth.uid() = sender_id AND public.is_group_member(group_id, auth.uid()));

DROP POLICY IF EXISTS "messages_delete_sender_or_admin" ON public.messages;
CREATE POLICY "messages_delete_sender_or_admin"
  ON public.messages
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = sender_id
    OR public.is_group_admin(group_id, auth.uid())
  );

-- NOTIFICATIONS
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own"
  ON public.notifications
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. TRUSTED SERVER-SIDE RPC FUNCTIONS
-- ----------------------------------------------------------------------------

-- Check username availability without exposing profile rows
CREATE OR REPLACE FUNCTION public.check_username_available(p_username TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT := trim(p_username);
BEGIN
  IF v_clean !~ '^[A-Za-z0-9_]{3,20}$' THEN
    RETURN FALSE;
  END IF;

  IF lower(v_clean) IN (
    'admin', 'administrator', 'root', 'system', 'support', 'connectx',
    'moderator', 'mod', 'staff', 'official', 'security', 'help', 'null', 'undefined'
  ) THEN
    RETURN FALSE;
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE lower(p.username) = lower(v_clean)
      AND p.id <> COALESCE(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
  );
END;
$$;

-- Create a group atomically with server-generated cryptographic invite code & rate limit
CREATE OR REPLACE FUNCTION public.create_group(
  p_name TEXT,
  p_description TEXT DEFAULT '',
  p_avatar_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_name TEXT := trim(COALESCE(p_name, ''));
  v_desc TEXT := trim(COALESCE(p_description, ''));
  v_avatar TEXT := NULLIF(trim(COALESCE(p_avatar_url, '')), '');
  v_recent_groups INTEGER;
  v_code TEXT;
  v_hash TEXT;
  v_group_id UUID;
  v_created_at TIMESTAMPTZ;
  v_attempts INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_uid) THEN
    RAISE EXCEPTION 'PROFILE_REQUIRED';
  END IF;

  IF char_length(v_name) < 3 OR char_length(v_name) > 40 THEN
    RAISE EXCEPTION 'INVALID_GROUP_NAME';
  END IF;

  IF char_length(v_desc) > 280 THEN
    RAISE EXCEPTION 'INVALID_GROUP_DESCRIPTION';
  END IF;

  IF v_avatar IS NOT NULL AND NOT (
    v_avatar LIKE '/src/assets/images/%' OR v_avatar ~* '^https://[^\s]+$'
  ) THEN
    RAISE EXCEPTION 'INVALID_AVATAR_URL';
  END IF;

  -- Rate limit: max 10 groups created per hour per user
  SELECT count(*)
  INTO v_recent_groups
  FROM public.groups g
  WHERE g.owner_id = v_uid
    AND g.created_at > now() - interval '1 hour';

  IF v_recent_groups >= 10 THEN
    RAISE EXCEPTION 'GROUP_CREATION_RATE_LIMIT';
  END IF;

  LOOP
    v_attempts := v_attempts + 1;
    v_code := public.generate_secure_invite_code();
    v_hash := public.hash_invite_code(v_code);

    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.groups WHERE invite_code_hash = v_hash
    );

    IF v_attempts >= 15 THEN
      RAISE EXCEPTION 'CODE_GENERATION_FAILED';
    END IF;
  END LOOP;

  INSERT INTO public.groups (name, description, avatar_url, invite_code_hash, owner_id)
  VALUES (v_name, v_desc, v_avatar, v_hash, v_uid)
  RETURNING id, created_at INTO v_group_id, v_created_at;

  INSERT INTO public.group_invite_codes (group_id, code)
  VALUES (v_group_id, v_code);

  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (v_group_id, v_uid, 'admin');

  RETURN jsonb_build_object(
    'id', v_group_id,
    'name', v_name,
    'description', v_desc,
    'avatar_url', v_avatar,
    'invite_code', v_code,
    'created_at', v_created_at
  );
END;
$$;

-- Join a group securely by invitation code
CREATE OR REPLACE FUNCTION public.join_group_by_code(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_clean_code TEXT := upper(trim(COALESCE(p_code, '')));
  v_hash TEXT;
  v_group RECORD;
  v_member_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_uid) THEN
    RAISE EXCEPTION 'PROFILE_REQUIRED';
  END IF;

  IF v_clean_code !~ '^[A-Z0-9]{6}$' THEN
    RAISE EXCEPTION 'INVALID_INVITE_CODE';
  END IF;

  v_hash := public.hash_invite_code(v_clean_code);

  SELECT id, name, description, avatar_url, max_members, is_active
  INTO v_group
  FROM public.groups
  WHERE invite_code_hash = v_hash;

  IF v_group.id IS NULL THEN
    RAISE EXCEPTION 'GROUP_NOT_FOUND';
  END IF;

  IF NOT v_group.is_active THEN
    RAISE EXCEPTION 'GROUP_UNAVAILABLE';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.group_members
    WHERE group_id = v_group.id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'ALREADY_MEMBER';
  END IF;

  SELECT count(*)
  INTO v_member_count
  FROM public.group_members
  WHERE group_id = v_group.id;

  IF v_member_count >= v_group.max_members THEN
    RAISE EXCEPTION 'GROUP_FULL';
  END IF;

  INSERT INTO public.group_members (group_id, user_id, role)
  VALUES (v_group.id, v_uid, 'member');

  RETURN jsonb_build_object(
    'id', v_group.id,
    'name', v_group.name,
    'description', v_group.description,
    'avatar_url', v_group.avatar_url
  );
END;
$$;

-- Regenerate invitation code (Admin only)
CREATE OR REPLACE FUNCTION public.regenerate_invite_code(p_group_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_code TEXT;
  v_hash TEXT;
  v_attempts INTEGER := 0;
BEGIN
  IF v_uid IS NULL OR NOT public.is_group_admin(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  LOOP
    v_attempts := v_attempts + 1;
    v_code := public.generate_secure_invite_code();
    v_hash := public.hash_invite_code(v_code);

    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.groups WHERE invite_code_hash = v_hash
    );

    IF v_attempts >= 15 THEN
      RAISE EXCEPTION 'CODE_GENERATION_FAILED';
    END IF;
  END LOOP;

  UPDATE public.groups
  SET invite_code_hash = v_hash,
      updated_at = now()
  WHERE id = p_group_id;

  INSERT INTO public.group_invite_codes (group_id, code, updated_at)
  VALUES (p_group_id, v_code, now())
  ON CONFLICT (group_id)
  DO UPDATE SET code = EXCLUDED.code, updated_at = EXCLUDED.updated_at;

  RETURN v_code;
END;
$$;

-- Update group settings (Admin only)
CREATE OR REPLACE FUNCTION public.update_group_settings(
  p_group_id UUID,
  p_name TEXT,
  p_description TEXT DEFAULT '',
  p_avatar_url TEXT DEFAULT NULL,
  p_allow_member_invite BOOLEAN DEFAULT TRUE
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_name TEXT := trim(COALESCE(p_name, ''));
  v_desc TEXT := trim(COALESCE(p_description, ''));
  v_avatar TEXT := NULLIF(trim(COALESCE(p_avatar_url, '')), '');
BEGIN
  IF v_uid IS NULL OR NOT public.is_group_admin(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF char_length(v_name) < 3 OR char_length(v_name) > 40 THEN
    RAISE EXCEPTION 'INVALID_GROUP_NAME';
  END IF;

  IF char_length(v_desc) > 280 THEN
    RAISE EXCEPTION 'INVALID_GROUP_DESCRIPTION';
  END IF;

  IF v_avatar IS NOT NULL AND NOT (
    v_avatar LIKE '/src/assets/images/%' OR v_avatar ~* '^https://[^\s]+$'
  ) THEN
    RAISE EXCEPTION 'INVALID_AVATAR_URL';
  END IF;

  UPDATE public.groups
  SET name = v_name,
      description = v_desc,
      avatar_url = v_avatar,
      allow_member_invite = COALESCE(p_allow_member_invite, TRUE),
      updated_at = now()
  WHERE id = p_group_id;
END;
$$;

-- Remove member (Admin only, cannot remove owner)
CREATE OR REPLACE FUNCTION public.remove_group_member(
  p_group_id UUID,
  p_target_user_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_owner_id UUID;
BEGIN
  IF v_uid IS NULL OR NOT public.is_group_admin(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT owner_id INTO v_owner_id FROM public.groups WHERE id = p_group_id;
  IF p_target_user_id = v_owner_id THEN
    RAISE EXCEPTION 'CANNOT_REMOVE_OWNER';
  END IF;

  DELETE FROM public.group_members
  WHERE group_id = p_group_id
    AND user_id = p_target_user_id;
END;
$$;

-- Leave group safely (transfers ownership if needed or deletes empty group)
CREATE OR REPLACE FUNCTION public.leave_group(p_group_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_owner_id UUID;
  v_next_member UUID;
BEGIN
  IF v_uid IS NULL OR NOT public.is_group_member(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'NOT_A_MEMBER';
  END IF;

  SELECT owner_id INTO v_owner_id FROM public.groups WHERE id = p_group_id;

  DELETE FROM public.group_members
  WHERE group_id = p_group_id AND user_id = v_uid;

  SELECT user_id INTO v_next_member
  FROM public.group_members
  WHERE group_id = p_group_id
  ORDER BY (role = 'admin') DESC, joined_at ASC
  LIMIT 1;

  IF v_next_member IS NULL THEN
    DELETE FROM public.groups WHERE id = p_group_id;
  ELSIF v_owner_id = v_uid THEN
    UPDATE public.groups SET owner_id = v_next_member, updated_at = now() WHERE id = p_group_id;
    UPDATE public.group_members SET role = 'admin' WHERE group_id = p_group_id AND user_id = v_next_member;
  END IF;
END;
$$;

-- Delete group (Admin only)
CREATE OR REPLACE FUNCTION public.delete_group(p_group_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT public.is_group_admin(p_group_id, v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  DELETE FROM public.groups WHERE id = p_group_id;
END;
$$;

-- Search messages only within groups the user belongs to
CREATE OR REPLACE FUNCTION public.search_my_messages(
  p_query TEXT,
  p_limit INTEGER DEFAULT 25
)
RETURNS TABLE (
  id UUID,
  group_id UUID,
  group_name TEXT,
  sender_id UUID,
  sender_username TEXT,
  content TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    m.id,
    m.group_id,
    g.name AS group_name,
    m.sender_id,
    p.username AS sender_username,
    m.content,
    m.created_at
  FROM public.messages m
  JOIN public.group_members gm ON gm.group_id = m.group_id AND gm.user_id = auth.uid()
  JOIN public.groups g ON g.id = m.group_id
  JOIN public.profiles p ON p.id = m.sender_id
  WHERE trim(p_query) <> ''
    AND m.content ILIKE '%' || replace(replace(trim(p_query), '%', '\%'), '_', '\_') || '%'
  ORDER BY m.created_at DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 50);
$$;

-- Grant execution on RPCs strictly to authenticated users
REVOKE ALL ON FUNCTION public.check_username_available(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_group(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.join_group_by_code(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.regenerate_invite_code(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_group_settings(UUID, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.remove_group_member(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.leave_group(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_group(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_my_messages(TEXT, INTEGER) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.check_username_available(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_group(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_group_by_code(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.regenerate_invite_code(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_group_settings(UUID, TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_group_member(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_group(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_group(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_my_messages(TEXT, INTEGER) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. REALTIME PUBLICATION
-- ----------------------------------------------------------------------------

ALTER TABLE public.messages REPLICA IDENTITY FULL;
ALTER TABLE public.group_members REPLICA IDENTITY FULL;
ALTER TABLE public.notifications REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'groups'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.groups;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'group_members'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.group_members;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;
