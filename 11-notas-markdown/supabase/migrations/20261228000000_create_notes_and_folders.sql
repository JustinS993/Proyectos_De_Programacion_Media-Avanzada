create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (length(trim(name)) > 0),
  user_id uuid not null references auth.users (id) on delete cascade
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null,
  content text not null default '',
  folder_id uuid references public.folders (id) on delete set null,
  user_id uuid not null references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now()
);

create index if not exists folders_user_id_idx on public.folders (user_id);
create index if not exists notes_user_updated_at_idx on public.notes (user_id, updated_at desc);
create index if not exists notes_folder_id_idx on public.notes (folder_id);

create or replace function public.set_note_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists notes_set_updated_at on public.notes;
create trigger notes_set_updated_at
  before update on public.notes
  for each row execute function public.set_note_updated_at();

alter table public.folders enable row level security;
alter table public.notes enable row level security;

grant select, insert, update, delete on public.folders to authenticated;
grant select, insert, update, delete on public.notes to authenticated;
grant select on public.folders, public.notes to anon;

drop policy if exists folders_select_own on public.folders;
create policy folders_select_own on public.folders
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists folders_insert_own on public.folders;
create policy folders_insert_own on public.folders
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists folders_update_own on public.folders;
create policy folders_update_own on public.folders
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists folders_delete_own on public.folders;
create policy folders_delete_own on public.folders
  for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists notes_select_own on public.notes;
create policy notes_select_own on public.notes
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists notes_insert_own on public.notes;
create policy notes_insert_own on public.notes
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      folder_id is null
      or exists (
        select 1 from public.folders
        where folders.id = notes.folder_id and folders.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists notes_update_own on public.notes;
create policy notes_update_own on public.notes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      folder_id is null
      or exists (
        select 1 from public.folders
        where folders.id = notes.folder_id and folders.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists notes_delete_own on public.notes;
create policy notes_delete_own on public.notes
  for delete to authenticated using ((select auth.uid()) = user_id);
