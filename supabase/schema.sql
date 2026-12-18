-- Cartão fidelidade - piloto
-- Rode este arquivo inteiro no Supabase > SQL Editor.

create extension if not exists pgcrypto;

-- Lojas participantes do piloto
create table if not exists lojas (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  nome text not null,
  cor_fundo text not null default '#7c3aed',
  logo_url text,
  carimbos_para_premio int not null default 10 check (carimbos_para_premio between 1 and 50),
  premio text not null default '1 sorvete grátis',
  mensagem_proximidade text default 'Vem tomar um sorvete com a gente!',
  latitude double precision,
  longitude double precision,
  pin_atendente_hash text not null,
  pin_painel_hash text not null,
  intervalo_min_carimbo_min int not null default 5,
  criado_em timestamptz not null default now()
);

-- Um cartão por cliente por loja
create table if not exists cartoes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references lojas(id) on delete cascade,
  codigo text unique not null,
  nome text not null,
  telefone text not null,
  carimbos int not null default 0,
  premios_resgatados int not null default 0,
  aceitou_termos_em timestamptz not null,
  ultimo_carimbo_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (loja_id, telefone)
);

-- Histórico: cada carimbo e cada resgate
create table if not exists eventos (
  id bigint generated always as identity primary key,
  loja_id uuid not null references lojas(id) on delete cascade,
  cartao_id uuid not null references cartoes(id) on delete cascade,
  tipo text not null check (tipo in ('carimbo', 'resgate')),
  criado_em timestamptz not null default now()
);

create index if not exists eventos_loja_data on eventos (loja_id, criado_em desc);

-- Ninguém acessa pelo navegador: só o servidor, com a chave service_role.
alter table lojas enable row level security;
alter table cartoes enable row level security;
alter table eventos enable row level security;

-- Dá um carimbo de forma atômica (evita carimbo duplo e respeita o intervalo mínimo)
create or replace function dar_carimbo(p_loja_id uuid, p_codigo text)
returns cartoes
language plpgsql
as $$
declare
  c cartoes;
  intervalo int;
begin
  select intervalo_min_carimbo_min into intervalo from lojas where id = p_loja_id;

  select * into c from cartoes
   where loja_id = p_loja_id and codigo = p_codigo
   for update;

  if not found then
    raise exception 'cartao_nao_encontrado';
  end if;

  if c.ultimo_carimbo_em is not null
     and c.ultimo_carimbo_em > now() - make_interval(mins => intervalo) then
    raise exception 'carimbo_recente';
  end if;

  update cartoes
     set carimbos = carimbos + 1, ultimo_carimbo_em = now()
   where id = c.id
  returning * into c;

  insert into eventos (loja_id, cartao_id, tipo) values (p_loja_id, c.id, 'carimbo');
  return c;
end;
$$;

-- Resgata o prêmio: desconta os carimbos da meta
create or replace function resgatar_premio(p_loja_id uuid, p_codigo text)
returns cartoes
language plpgsql
as $$
declare
  c cartoes;
  meta int;
begin
  select carimbos_para_premio into meta from lojas where id = p_loja_id;

  select * into c from cartoes
   where loja_id = p_loja_id and codigo = p_codigo
   for update;

  if not found then
    raise exception 'cartao_nao_encontrado';
  end if;

  if c.carimbos < meta then
    raise exception 'carimbos_insuficientes';
  end if;

  update cartoes
     set carimbos = carimbos - meta, premios_resgatados = premios_resgatados + 1
   where id = c.id
  returning * into c;

  insert into eventos (loja_id, cartao_id, tipo) values (p_loja_id, c.id, 'resgate');
  return c;
end;
$$;

revoke execute on function dar_carimbo(uuid, text) from public, anon, authenticated;
revoke execute on function resgatar_premio(uuid, text) from public, anon, authenticated;
