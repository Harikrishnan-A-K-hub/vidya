-- Vidya migration 2: spaced repetition
-- Run once in Supabase: SQL Editor → New query → paste → Run.

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  document_id uuid not null unique references public.documents (id) on delete cascade,
  stage int not null default 0,               -- 0..5 → review after 1,3,7,14,30,60 days
  next_review_at timestamptz not null default now() + interval '1 day',
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.reviews enable row level security;
create policy "own reviews" on public.reviews
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index reviews_due_idx on public.reviews (user_id, next_review_at);

-- Schedule a first review for every document that already has notes.
insert into public.reviews (user_id, subject_id, document_id)
select user_id, subject_id, document_id from public.notes
on conflict (document_id) do nothing;
