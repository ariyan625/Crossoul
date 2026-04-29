-- ================================================================
-- Push notification data enrichment
-- Adds senderName, senderId, messagePreview to FCM data payload so the
-- native client can render rich notifications + reply without an extra fetch.
-- ================================================================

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
      jsonb_build_object(
        'type',           'message',
        'conversationId', NEW.conversation_id::text,
        'senderId',       NEW.sender_id::text,
        'senderName',     COALESCE(v_sender, ''),
        'messagePreview', v_body,
        'sentAt',         to_char(NEW.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      )
    );
  END LOOP;

  RETURN NEW;
END;
$$;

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
    jsonb_build_object(
      'type',         'connection_request',
      'requestId',    NEW.id::text,
      'requesterId',  NEW.requester_id::text,
      'senderName',   COALESCE(v_requester, '')
    )
  );

  RETURN NEW;
END;
$$;
