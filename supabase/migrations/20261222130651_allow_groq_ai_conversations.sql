-- Keep historical Google conversation metadata valid while making Groq the default.
alter table public.ai_conversations
  alter column provider set default 'groq',
  alter column model set default 'openai/gpt-oss-120b';

alter table public.ai_conversations
  drop constraint if exists ai_conversations_provider_check;

alter table public.ai_conversations
  add constraint ai_conversations_provider_check
  check (provider in ('google', 'groq'));
