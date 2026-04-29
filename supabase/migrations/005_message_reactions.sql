-- Message reactions: one row per user/message/emoji, toggle via unique constraint
create table if not exists message_reactions (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid references messages(id) on delete cascade not null,
  user_id     uuid references users(id) on delete cascade not null,
  emoji       text not null,
  created_at  timestamptz default now() not null,
  unique(message_id, user_id, emoji)
);

-- RLS
alter table message_reactions enable row level security;

create policy "members can read reactions"
  on message_reactions for select
  using (
    exists (
      select 1 from conversation_members cm
      join messages m on m.id = message_reactions.message_id
      where cm.conversation_id = m.conversation_id
        and cm.user_id = auth.uid()
    )
  );

create policy "members can insert reactions"
  on message_reactions for insert
  with check (
    user_id = auth.uid() and
    exists (
      select 1 from conversation_members cm
      join messages m on m.id = message_id
      where cm.conversation_id = m.conversation_id
        and cm.user_id = auth.uid()
    )
  );

create policy "users can delete own reactions"
  on message_reactions for delete
  using (user_id = auth.uid());

-- Index for fast reaction lookups per message
create index if not exists idx_reactions_message_id on message_reactions(message_id);
