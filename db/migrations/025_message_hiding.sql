-- Staff can remove a reported private message (Terms 13). A removed message drops out of the conversation for both people.
alter table messages add column hidden_at timestamptz;

drop policy messages_read on messages;
create policy messages_read on messages for select to app_user
  using (in_conversation(conversation_id) and hidden_at is null);
