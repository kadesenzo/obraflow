-- BuildFlow AI — Schema Multi-Tenant para Supabase (PostgreSQL)
-- Execute este script completo no SQL Editor do seu projeto Supabase.
-- Ele é seguro para reexecução (idempotente) e ativa Row Level Security (RLS)
-- em todas as tabelas com isolamento estrito por empresa (company_id).

create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. EMPRESAS (TENANTS) E PERFIS DE USUÁRIO
-- =============================================================================

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cnpj text not null default '',
  city text not null default '',
  plan text not null default 'professional' check (plan in ('starter', 'professional', 'enterprise')),
  owner_name text not null default '',
  owner_email text not null default '',
  whatsapp_number text not null default '',
  auto_notify_low_stock boolean not null default true,
  auto_notify_overdue boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  email text not null,
  role text not null default 'admin' check (role in ('admin', 'engenheiro', 'mestre', 'financeiro', 'almoxarife', 'cliente')),
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_company_id on public.profiles (company_id);

-- Funções auxiliares para RLS (evitam recursão e isolam cada construtora)
create or replace function public.current_company_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select company_id from public.profiles where id = auth.uid() limit 1;
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() limit 1;
$$;

-- Trigger: cria empresa e perfil admin automaticamente ao cadastrar no Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_company_id uuid;
  v_name text;
  v_company_name text;
  v_cnpj text;
  v_city text;
  v_whatsapp text;
  v_plan text;
begin
  v_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1));
  v_company_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'company_name'), ''), 'Minha Construtora');
  v_cnpj := coalesce(trim(new.raw_user_meta_data ->> 'cnpj'), '');
  v_city := coalesce(trim(new.raw_user_meta_data ->> 'city'), '');
  v_whatsapp := coalesce(trim(new.raw_user_meta_data ->> 'whatsapp_number'), '');
  v_plan := coalesce(new.raw_user_meta_data ->> 'plan', 'professional');

  if v_plan not in ('starter', 'professional', 'enterprise') then
    v_plan := 'professional';
  end if;

  insert into public.companies (name, cnpj, city, plan, owner_name, owner_email, whatsapp_number)
  values (v_company_name, v_cnpj, v_city, v_plan, v_name, new.email, v_whatsapp)
  returning id into new_company_id;

  insert into public.profiles (id, company_id, name, email, role)
  values (new.id, new_company_id, v_name, new.email, 'admin');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger: impede alteração indevida de company_id ou role no próprio perfil
create or replace function public.prevent_profile_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.company_id is distinct from old.company_id then
    raise exception 'Não é permitido alterar o company_id do perfil.';
  end if;
  if new.role is distinct from old.role and public.current_user_role() <> 'admin' then
    raise exception 'Apenas administradores podem alterar permissões.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_escalation on public.profiles;
create trigger trg_prevent_profile_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_escalation();

-- =============================================================================
-- 2. TABELAS OPERACIONAIS DA BUILDFlow AI
-- =============================================================================

create table if not exists public.projects (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  code text not null default '',
  name text not null,
  address text not null default '',
  city text not null default '',
  client_name text not null default '',
  client_email text not null default '',
  engineer_name text not null default '',
  start_date text not null default '',
  expected_end_date text not null default '',
  initial_budget numeric not null default 0,
  contract_value numeric not null default 0,
  status text not null default 'planejamento' check (status in ('planejamento', 'andamento', 'atrasada', 'pausada', 'concluida')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  image_url text,
  description text not null default '',
  client_portal_enabled boolean not null default false,
  client_visible_sections jsonb not null default '{"progresso":true,"fotos":true,"cronograma":true,"relatorios":true,"documentos":true,"os":true,"comunicados":true}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.diary_entries (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  project_id text not null,
  date text not null,
  responsible text not null default '',
  raw_text text not null default '',
  title text not null default '',
  weather text not null default 'Não informado',
  activities jsonb not null default '[]'::jsonb,
  team_count integer not null default 0,
  team_details text not null default '',
  materials_received jsonb not null default '[]'::jsonb,
  occurrences jsonb not null default '[]'::jsonb,
  observations text not null default '',
  next_day_suggestion text,
  media jsonb not null default '[]'::jsonb,
  status text not null default 'rascunho' check (status in ('rascunho', 'revisao', 'aprovado')),
  ai_structured boolean not null default false,
  approved_by text,
  approved_at text,
  visible_to_client boolean not null default false,
  created_at text not null default (now()::text),
  primary key (company_id, id)
);

create table if not exists public.schedule_stages (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  project_id text not null,
  "order" integer not null default 1,
  name text not null,
  responsible text not null default '',
  planned_start text not null default '',
  planned_end text not null default '',
  actual_start text,
  actual_end text,
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  dependency_id text,
  status text not null default 'nao_iniciada' check (status in ('nao_iniciada', 'em_andamento', 'concluida', 'atrasada')),
  notes text,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.financial_transactions (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  project_id text not null default '',
  type text not null check (type in ('entrada', 'saida')),
  category text not null,
  description text not null,
  amount numeric not null default 0,
  due_date text not null default '',
  paid_date text,
  status text not null default 'pendente' check (status in ('pago', 'pendente', 'atrasado')),
  supplier_or_client text,
  document_ref text,
  notes text,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.work_orders (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  number text not null,
  project_id text not null default '',
  title text not null,
  type text not null check (type in ('os', 'nota_fiscal', 'recibo', 'nota_obra')),
  priority text not null default 'media' check (priority in ('baixa', 'media', 'alta', 'urgente')),
  status text not null default 'aberta' check (status in ('aberta', 'em_execucao', 'aguardando_material', 'concluida', 'cancelada')),
  responsible text not null default '',
  requester text not null default '',
  created_at text not null default '',
  due_date text not null default '',
  completed_at text,
  description text not null default '',
  document_number text,
  supplier_or_client text,
  items jsonb not null default '[]'::jsonb,
  checklist jsonb not null default '[]'::jsonb,
  notes text not null default '',
  visible_to_client boolean not null default false,
  primary key (company_id, id)
);

create table if not exists public.materials (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  code text not null default '',
  name text not null,
  category text not null default '',
  unit text not null default 'un',
  available_qty numeric not null default 0,
  min_qty numeric not null default 0,
  unit_price numeric not null default 0,
  supplier_id text,
  location text not null default '',
  last_updated text not null default '',
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.material_movements (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  material_id text not null,
  project_id text not null default '',
  type text not null check (type in ('entrada', 'saida', 'ajuste')),
  qty numeric not null default 0,
  date text not null default '',
  responsible text not null default '',
  unit_cost numeric,
  notes text,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.employees (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  role_title text not null default '',
  system_role text not null default 'mestre' check (system_role in ('admin', 'engenheiro', 'mestre', 'financeiro', 'almoxarife', 'cliente')),
  team text not null default '',
  phone text not null default '',
  email text not null default '',
  document text not null default '',
  hourly_rate numeric not null default 0,
  allocated_project_ids jsonb not null default '[]'::jsonb,
  status text not null default 'ativo' check (status in ('ativo', 'afastado', 'ferias')),
  avatar_url text,
  certifications jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.time_logs (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  employee_id text not null,
  project_id text not null,
  date text not null,
  hours numeric not null default 0,
  activity text not null default '',
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.suppliers (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  cnpj text not null default '',
  category text not null default '',
  contact_name text not null default '',
  phone text not null default '',
  email text not null default '',
  city text not null default '',
  rating numeric not null default 5,
  products jsonb not null default '[]'::jsonb,
  payment_terms text not null default '',
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.purchase_quotes (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  code text not null,
  project_id text not null default '',
  material_name text not null,
  qty numeric not null default 0,
  unit text not null default 'un',
  status text not null default 'cotando' check (status in ('cotando', 'aprovada', 'pedido_emitido', 'entregue')),
  created_at text not null default '',
  offers jsonb not null default '[]'::jsonb,
  notes text,
  primary key (company_id, id)
);

create table if not exists public.purchase_orders (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  code text not null,
  project_id text not null default '',
  supplier_id text not null,
  material_id text,
  description text not null default '',
  qty numeric not null default 0,
  unit text not null default 'un',
  total_amount numeric not null default 0,
  expected_delivery text not null default '',
  status text not null default 'emitido' check (status in ('emitido', 'em_transito', 'entregue', 'cancelado')),
  created_at text not null default '',
  synced_to_stock boolean not null default false,
  synced_to_finance boolean not null default false,
  primary key (company_id, id)
);

create table if not exists public.project_documents (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  project_id text not null default '',
  category text not null,
  name text not null,
  file_type text not null default '',
  size_label text not null default '',
  uploaded_by text not null default '',
  uploaded_at text not null default '',
  version text not null default '1.0',
  visible_to_client boolean not null default false,
  data_url text,
  notes text,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.occurrences (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  project_id text not null,
  title text not null,
  severity text not null default 'media' check (severity in ('baixa', 'media', 'alta', 'critica')),
  status text not null default 'aberta' check (status in ('aberta', 'em_tratativa', 'resolvida')),
  date text not null default '',
  responsible text not null default '',
  description text not null default '',
  resolution text,
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.client_announcements (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  project_id text not null,
  title text not null,
  message text not null,
  author text not null default '',
  date text not null default '',
  created_at timestamptz not null default now(),
  primary key (company_id, id)
);

create table if not exists public.saved_reports (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  type text not null,
  title text not null,
  project_id text not null default '',
  period_label text not null default '',
  created_at text not null default '',
  summary text not null default '',
  visible_to_client boolean not null default false,
  primary key (company_id, id)
);

create table if not exists public.whatsapp_messages (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  sender text not null default '',
  phone text not null default '',
  direction text not null check (direction in ('recebida', 'enviada')),
  content text not null default '',
  intent text,
  project_id text,
  created_at text not null default (now()::text),
  processed boolean not null default false,
  primary key (company_id, id)
);

create table if not exists public.ai_chat_messages (
  id text not null,
  company_id uuid not null references public.companies (id) on delete cascade,
  agent text not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at text not null default (now()::text),
  primary key (company_id, id)
);

-- Índices para performance
create index if not exists idx_diary_project on public.diary_entries (company_id, project_id);
create index if not exists idx_schedule_project on public.schedule_stages (company_id, project_id);
create index if not exists idx_finance_project on public.financial_transactions (company_id, project_id);
create index if not exists idx_wo_project on public.work_orders (company_id, project_id);
create index if not exists idx_mov_material on public.material_movements (company_id, material_id);
create index if not exists idx_timelogs_emp on public.time_logs (company_id, employee_id);
create index if not exists idx_docs_project on public.project_documents (company_id, project_id);
create index if not exists idx_occ_project on public.occurrences (company_id, project_id);

-- =============================================================================
-- 3. ROW LEVEL SECURITY (RLS) EM TODAS AS TABELAS
-- =============================================================================

alter table public.companies enable row level security;
alter table public.profiles enable row level security;

drop policy if exists "company_select_own" on public.companies;
create policy "company_select_own" on public.companies
  for select using (id = public.current_company_id());

drop policy if exists "company_update_admin" on public.companies;
create policy "company_update_admin" on public.companies
  for update using (id = public.current_company_id() and public.current_user_role() = 'admin')
  with check (id = public.current_company_id() and public.current_user_role() = 'admin');

drop policy if exists "profiles_select_tenant" on public.profiles;
create policy "profiles_select_tenant" on public.profiles
  for select using (company_id = public.current_company_id());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and company_id = public.current_company_id());

-- Aplica políticas padrão de isolamento multi-tenant para todas as tabelas operacionais
do $$
declare
  tbl text;
  tables text[] := array[
    'projects',
    'diary_entries',
    'schedule_stages',
    'financial_transactions',
    'work_orders',
    'materials',
    'material_movements',
    'employees',
    'time_logs',
    'suppliers',
    'purchase_quotes',
    'purchase_orders',
    'project_documents',
    'occurrences',
    'client_announcements',
    'saved_reports',
    'whatsapp_messages',
    'ai_chat_messages'
  ];
begin
  foreach tbl in array tables loop
    execute format('alter table public.%I enable row level security;', tbl);
    execute format('drop policy if exists "tenant_select" on public.%I;', tbl);
    execute format('drop policy if exists "tenant_insert" on public.%I;', tbl);
    execute format('drop policy if exists "tenant_update" on public.%I;', tbl);
    execute format('drop policy if exists "tenant_delete" on public.%I;', tbl);

    execute format(
      'create policy "tenant_select" on public.%I for select using (company_id = public.current_company_id());',
      tbl
    );
    execute format(
      'create policy "tenant_insert" on public.%I for insert with check (company_id = public.current_company_id());',
      tbl
    );
    execute format(
      'create policy "tenant_update" on public.%I for update using (company_id = public.current_company_id()) with check (company_id = public.current_company_id());',
      tbl
    );
    execute format(
      'create policy "tenant_delete" on public.%I for delete using (company_id = public.current_company_id());',
      tbl
    );
  end loop;
end;
$$;
