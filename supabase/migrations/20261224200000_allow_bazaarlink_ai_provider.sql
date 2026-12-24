-- Add BazaarLink as a supported chat provider without changing existing defaults.
alter table public.ai_conversations
  drop constraint if exists ai_conversations_provider_check;

alter table public.ai_conversations
  add constraint ai_conversations_provider_check
  check (provider in ('google', 'groq', 'bazaarlink'));

alter table public.ai_generation_events
  drop constraint if exists ai_generation_events_provider_check;

alter table public.ai_generation_events
  add constraint ai_generation_events_provider_check
  check (provider in ('groq', 'google', 'bazaarlink'));
