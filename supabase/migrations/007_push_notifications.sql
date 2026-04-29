-- ================================================================
-- Push Notifications: device tokens + triggers that call send-push edge function
-- ================================================================

-- ── Tokens table ──
CREATE TABLE IF NOT EXISTS user_push_tokens (
  id          uuid          DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     uuid          NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token       text          NOT NULL,
  platform    text          NOT NULL CHECK (platform IN ('web','android','ios')),
  device_id   text,
  created_at  timestamptz   NOT NULL DEFAULT now(),
  last_seen_at timestamptz  NOT NULL DEFAULT now(),
  UNIQUE (token)
  
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON user_push_tokens(user_id);

ALTER TABLE user_push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users manage own push tokens" ON user_push_tokens;
CREATE POLICY "users manage own push tokens" ON user_push_tokens
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ── http extension for trigger → edge function ──
-- pg_net is available on Supabase by default; if not, run: CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- ── Helper: invoke send-push edge function ──
-- Reads project URL + service role key from Vault. To set them, run once in SQL editor:
--   SELECT vault.create_secret('https://YOUR_PROJECT.supabase.co', 'project_url');
--   SELECT vault.create_secret('YOUR_SERVICE_ROLE_KEY',           'service_role_key');
CREATE OR REPLACE FUNCTION send_push_notification(
  p_user_id uuid,
  p_title   text,
  p_body    text,
  p_data    jsonb DEFAULT '{}'::jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_url  text;
  v_key  text;
BEGIN
  SELECT decrypted_secret INTO v_url FROM vault.decrypted_secrets WHERE name = 'project_url'      LIMIT 1;
  SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'service_role_key' LIMIT 1;
  IF v_url IS NULL OR v_key IS NULL THEN
    RAISE NOTICE 'send_push_notification: vault secrets not set; skipping';
    RETURN;
  END IF;

  PERFORM net.http_post(
    url     := v_url || '/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || v_key
    ),
    body    := jsonb_build_object(
      'userId', p_user_id,
      'title',  p_title,
      'body',   p_body,
      'data',   p_data
    )
  );
END;
$$;

-- ── Trigger: new message → push to other conversation members ──
CREATE OR REPLACE FUNCTION on_message_insert_push() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_member  record;
  v_sender  text;
  v_body    text;
BEGIN
  SELECT username INTO v_sender FROM users WHERE id = NEW.sender_id;

  v_body := COALESCE(
    CASE WHEN length(NEW.content) > 80 THEN substring(NEW.content from 1 for 80) || '…' ELSE NEW.content END,
    'Sent an attachment'
  );

  FOR v_member IN
    SELECT user_id FROM conversation_members
    WHERE conversation_id = NEW.conversation_id AND user_id <> NEW.sender_id
  LOOP
    PERFORM send_push_notification(
      v_member.user_id,
      COALESCE(v_sender, 'New message'),
      v_body,
      jsonb_build_object('type','message','conversationId', NEW.conversation_id::text)
    );
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_message_push ON messages;
CREATE TRIGGER trg_message_push AFTER INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION on_message_insert_push();

-- ── Trigger: new connection request → push to receiver ──
CREATE OR REPLACE FUNCTION on_connection_insert_push() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_requester text;
BEGIN
  IF NEW.status <> 'pending' THEN RETURN NEW; END IF;

  SELECT username INTO v_requester FROM users WHERE id = NEW.requester_id;

  PERFORM send_push_notification(
    NEW.receiver_id,
    COALESCE(v_requester, 'Someone'),
    'wants to connect with you',
    jsonb_build_object('type','connection_request','requestId', NEW.id::text)
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_connection_push ON connections;
CREATE TRIGGER trg_connection_push AFTER INSERT ON connections
  FOR EACH ROW EXECUTE FUNCTION on_connection_insert_push();
