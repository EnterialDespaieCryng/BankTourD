-- Выполнить в SQL Editor проекта Supabase.
create table if not exists public.group_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 160),
  phone text not null check (char_length(phone) between 5 and 30),
  organization text not null check (char_length(organization) between 2 and 200),
  contact_email text not null,
  group_size integer not null check (group_size between 1 and 100),
  status text not null default 'saved' check (status in ('saved','email_sent','awaiting_reply','confirmed','declined','error')),
  created_at timestamptz not null default now()
);
alter table public.group_requests enable row level security;
create policy "Users can view own requests" on public.group_requests
  for select to authenticated using (auth.uid() = user_id);
create policy "Users can create own requests" on public.group_requests
  for insert to authenticated with check (auth.uid() = user_id);
-- Пользователь не может сам менять статус заявки или читать чужие записи.
