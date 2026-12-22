-- Trazzo IA: piezas propuestas en el chat y una sola respuesta a la vez.

-- Las piezas que propone una respuesta: [{kind, title, summary}].
alter table app.ai_messages add column proposal jsonb
  check (proposal is null or jsonb_typeof(proposal) = 'array');

create unique index ai_messages_one_answer on app.ai_messages (conversation_id)
  where status = 'streaming';

-- Para encontrar pronto lo que se quedó a medias.
create index on app.ai_requests (created_at) where finished_at is null;
create index on app.credit_entries (ai_request_id);
