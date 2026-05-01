-- ================================================================
-- Message read receipts
-- ================================================================

CREATE TABLE IF NOT EXISTS public.message_reads (
  message_id  UUID        NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id     UUID        NOT NULL REFERENCES public.users(id)    ON DELETE CASCADE,
  read_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_message_reads_msg  ON message_reads(message_id);
CREATE INDEX IF NOT EXISTS idx_message_reads_user ON message_reads(user_id);

ALTER TABLE message_reads ENABLE ROW LEVEL SECURITY;

-- Users can only insert/update/delete their own read receipts
DROP POLICY IF EXISTS "users manage own reads" ON message_reads;
CREATE POLICY "users manage own reads" ON message_reads
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Members of a conversation can see all read receipts for messages in that conversation
DROP POLICY IF EXISTS "members can see reads" ON message_reads;
CREATE POLICY "members can see reads" ON message_reads
  FOR SELECT USING (
    EXISTS (
      SELECT 1
      FROM public.conversation_members cm
      JOIN public.messages m ON m.id = message_reads.message_id
      WHERE cm.conversation_id = m.conversation_id
        AND cm.user_id = auth.uid()
    )
  );
