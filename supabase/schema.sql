-- Vidya database schema
-- Run this whole file once in your Supabase project: SQL Editor → New query → paste → Run.

-- ============ TABLES ============

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  color text not null default 'indigo',
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  extracted_text text,
  created_at timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  document_id uuid not null unique references public.documents (id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

-- Phase 2: flashcards
create table public.decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  document_id uuid references public.documents (id) on delete set null,
  title text not null,
  created_at timestamptz not null default now()
);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  deck_id uuid not null references public.decks (id) on delete cascade,
  front text not null,
  back text not null,
  position int not null default 0
);

-- Phase 2: quizzes
create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  document_id uuid references public.documents (id) on delete set null,
  title text not null,
  created_at timestamptz not null default now()
);

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  question text not null,
  options jsonb not null,          -- array of answer strings
  correct_index int not null,
  explanation text,
  position int not null default 0
);

-- Phase 2: chat tutor
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

-- ============ INDEXES ============

create index documents_subject_idx on public.documents (subject_id);
create index notes_subject_idx on public.notes (subject_id);
create index decks_subject_idx on public.decks (subject_id);
create index cards_deck_idx on public.cards (deck_id);
create index quizzes_subject_idx on public.quizzes (subject_id);
create index quiz_questions_quiz_idx on public.quiz_questions (quiz_id);
create index chat_messages_subject_idx on public.chat_messages (subject_id, created_at);

-- ============ ROW LEVEL SECURITY ============
-- Every table: users can only touch rows where user_id = their own id.

alter table public.subjects enable row level security;
alter table public.documents enable row level security;
alter table public.notes enable row level security;
alter table public.decks enable row level security;
alter table public.cards enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.chat_messages enable row level security;

create policy "own subjects" on public.subjects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own documents" on public.documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own notes" on public.notes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own decks" on public.decks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own cards" on public.cards
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own quizzes" on public.quizzes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own quiz_questions" on public.quiz_questions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own chat_messages" on public.chat_messages
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============ STORAGE ============
-- Private bucket for uploaded PDFs. Files live under <user_id>/<uuid>.pdf,
-- and each user can only access their own folder.

insert into storage.buckets (id, name, public)
values ('pdfs', 'pdfs', false)
on conflict (id) do nothing;

create policy "own pdfs select" on storage.objects
  for select to authenticated
  using (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "own pdfs insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "own pdfs update" on storage.objects
  for update to authenticated
  using (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "own pdfs delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);
