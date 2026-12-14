-- 1) Create your host account in Supabase Authentication > Users.
-- 2) Copy that user's UUID and run:
-- insert into public.host_users(user_id) values ('YOUR-AUTH-USER-UUID');

create extension if not exists pgcrypto;

create table if not exists public.host_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create or replace function public.is_host()
returns boolean language sql stable security definer
set search_path = public
as $$ select exists(select 1 from public.host_users where user_id = auth.uid()); $$;

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  public_token text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  session_date date not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(session_id, student_id)
);
create table if not exists public.earnings (
  id uuid primary key default gen_random_uuid(),
  amount numeric(12,2) not null check(amount > 0),
  received_on date not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.host_users enable row level security;
alter table public.students enable row level security;
alter table public.sessions enable row level security;
alter table public.attendance enable row level security;
alter table public.earnings enable row level security;

drop policy if exists "host reads host list" on public.host_users;
create policy "host reads host list" on public.host_users for select to authenticated using (user_id = auth.uid());
drop policy if exists "hosts manage students" on public.students;
create policy "hosts manage students" on public.students for all to authenticated using (public.is_host()) with check (public.is_host());
drop policy if exists "hosts manage sessions" on public.sessions;
create policy "hosts manage sessions" on public.sessions for all to authenticated using (public.is_host()) with check (public.is_host());
drop policy if exists "hosts manage attendance" on public.attendance;
create policy "hosts manage attendance" on public.attendance for all to authenticated using (public.is_host()) with check (public.is_host());
drop policy if exists "hosts manage earnings" on public.earnings;
create policy "hosts manage earnings" on public.earnings for all to authenticated using (public.is_host()) with check (public.is_host());

create or replace function public.get_student_attendance(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare s public.students%rowtype; rec jsonb;
begin
  select * into s from public.students where public_token = p_token and active = true;
  if not found then return jsonb_build_object('found', false); end if;
  select coalesce(jsonb_agg(jsonb_build_object('session_date', x.session_date) order by x.session_date desc), '[]'::jsonb)
    into rec
    from (select se.session_date from public.attendance a join public.sessions se on se.id=a.session_id where a.student_id=s.id) x;
  return jsonb_build_object('found',true,'student_name',s.name,'attendance_count',jsonb_array_length(rec),'records',rec);
end;
$$;
revoke all on function public.get_student_attendance(text) from public;
grant execute on function public.get_student_attendance(text) to anon, authenticated;

-- Do not enable public table access. Student links can call only the attendance RPC above.
