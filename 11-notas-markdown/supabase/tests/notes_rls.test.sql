begin;
create extension if not exists pgtap with schema extensions;
select extensions.plan(11);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('10000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'notes-test-a@example.test', '', now(), now(), now()),
  ('10000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'notes-test-b@example.test', '', now(), now(), now())
on conflict (id) do nothing;

insert into public.folders (id, name, user_id)
values ('20000000-0000-0000-0000-000000000001', 'Carpeta A', '10000000-0000-0000-0000-000000000001');
insert into public.notes (id, title, content, folder_id, user_id)
values ('30000000-0000-0000-0000-000000000001', 'Nota A', '# Contenido', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001');

set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select extensions.is((select count(*)::int from public.notes), 0, 'anonymous users cannot read notes');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select extensions.is((select count(*)::int from public.notes), 1, 'owner can read their note');
select extensions.is((select count(*)::int from public.folders), 1, 'owner can read their folder');
insert into public.notes (id, title, content, user_id)
values ('30000000-0000-0000-0000-000000000002', 'Nota propia nueva', '', '10000000-0000-0000-0000-000000000001');
select extensions.is((select count(*)::int from public.notes), 2, 'owner can create a note');
update public.notes set title = 'Nota editada' where id = '30000000-0000-0000-0000-000000000001';
select extensions.is((select title from public.notes where id = '30000000-0000-0000-0000-000000000001'), 'Nota editada', 'owner can update their note');

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
select extensions.is((select count(*)::int from public.notes), 0, 'another user cannot read the note');
select extensions.throws_ok(
  $$insert into public.notes (title, content, user_id) values ('Foreign', '', '10000000-0000-0000-0000-000000000001')$$,
  '42501',
  'another user cannot create a note for the owner'
);
select extensions.throws_ok(
  $$insert into public.notes (title, content, folder_id, user_id) values ('Foreign folder', '', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002')$$,
  '42501',
  'another user cannot attach a note to the owner folder'
);
select extensions.is((select count(*)::int from public.folders), 0, 'another user cannot read the folder');
update public.notes set title = 'Cambio ajeno' where id = '30000000-0000-0000-0000-000000000001';
delete from public.notes where id = '30000000-0000-0000-0000-000000000001';

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select extensions.is((select title from public.notes where id = '30000000-0000-0000-0000-000000000001'), 'Nota editada', 'another user cannot change or delete the owner note');
delete from public.notes where id = '30000000-0000-0000-0000-000000000001';
select extensions.is((select count(*)::int from public.notes), 0, 'owner can delete their note');

select * from extensions.finish();
rollback;
