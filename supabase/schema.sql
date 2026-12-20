-- Cartão fidelidade - piloto (versão 3)
-- Rode este arquivo inteiro no Supabase > SQL Editor. Pode rodar de novo num banco que já existe:
-- ele só cria o que falta e atualiza as funções, sem apagar dados.
-- No modo local, o app roda este arquivo sozinho a cada início.

-- Lojas
create table if not exists lojas (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  nome text not null,
  nome_programa text not null default 'Clube de fidelidade',
  cor_fundo text not null default '#e11d48',
  logo_tipo text,
  logo_base64 text,
  carimbos_para_premio int not null default 10 check (carimbos_para_premio between 2 and 50),
  premio text not null default '1 sorvete grátis',
  validade_premio_dias int not null default 30,
  compra_minima_centavos int not null default 0,
  endereco text,
  latitude double precision,
  longitude double precision,
  email_contato text,
  pin_dono_hash text not null,
  config jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

-- Atendentes (cada um com seu PIN)
create table if not exists atendentes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references lojas(id) on delete cascade,
  nome text not null,
  pin_hash text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Cartões. Nasce no cadastro (NFC/QR da loja, balcão ou portal).
create table if not exists cartoes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references lojas(id) on delete cascade,
  codigo text unique not null,
  nome text,
  telefone text,
  cpf_hash text,
  aniversario_dia int check (aniversario_dia between 1 and 31),
  aniversario_mes int check (aniversario_mes between 1 and 12),
  cadastro_completo boolean not null default false,
  aceitou_termos_em timestamptz,
  bonus_pendente boolean not null default true,
  indicado_por uuid references cartoes(id) on delete set null,
  indicacoes_validas int not null default 0,
  carimbos int not null default 0,
  visitas int not null default 0,
  gasto_centavos bigint not null default 0,
  ultimo_carimbo_em timestamptz,
  ultimo_aviso_sumido_em timestamptz,
  substituido_por uuid references cartoes(id) on delete set null,
  criado_em timestamptz not null default now()
);
create unique index if not exists cartoes_loja_telefone on cartoes (loja_id, telefone) where telefone is not null and substituido_por is null;
create unique index if not exists cartoes_loja_cpf on cartoes (loja_id, cpf_hash) where cpf_hash is not null and substituido_por is null;

-- Presentes: prêmio da cartela, aniversário, indicação, 1ª compra, benefício de volta. Uso único e com validade.
create table if not exists presentes (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references lojas(id) on delete cascade,
  cartao_id uuid not null references cartoes(id) on delete cascade,
  tipo text not null check (tipo in ('premio', 'aniversario', 'indicacao', 'boasvindas', 'volta')),
  descricao text not null,
  valido_ate timestamptz not null,
  entregue_em timestamptz,
  entregue_por uuid references atendentes(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists presentes_cartao on presentes (cartao_id) where entregue_em is null;

-- Histórico
create table if not exists eventos (
  id bigint generated always as identity primary key,
  loja_id uuid not null references lojas(id) on delete cascade,
  cartao_id uuid not null references cartoes(id) on delete cascade,
  atendente_id uuid references atendentes(id) on delete set null,
  tipo text not null check (tipo in ('carimbo', 'presente', 'bonus')),
  quantidade int not null default 1,
  valor_centavos int,
  detalhe text,
  criado_em timestamptz not null default now()
);
create index if not exists eventos_loja_data on eventos (loja_id, criado_em desc);
create index if not exists eventos_cartao_data on eventos (cartao_id, criado_em desc);

-- Alertas de fraude
create table if not exists alertas (
  id bigint generated always as identity primary key,
  loja_id uuid not null references lojas(id) on delete cascade,
  titulo text not null,
  detalhe text,
  criado_em timestamptz not null default now()
);

-- Avisos enviados
create table if not exists avisos (
  id bigint generated always as identity primary key,
  loja_id uuid not null references lojas(id) on delete cascade,
  titulo text not null,
  texto text not null,
  publico text not null,
  pessoas int not null default 0,
  criado_em timestamptz not null default now()
);

-- ===== Versão 3: área do administrador (bloqueio e mensalidade) e origem do cadastro =====
alter table lojas add column if not exists bloqueada boolean not null default false;
alter table lojas add column if not exists motivo_bloqueio text;
alter table lojas add column if not exists bloqueada_em timestamptz;
alter table lojas add column if not exists responsavel text;
alter table lojas add column if not exists telefone_responsavel text;
alter table lojas add column if not exists mensalidade_centavos int not null default 0;
alter table lojas add column if not exists dia_vencimento int not null default 10;
alter table cartoes add column if not exists origem text;

-- Mensalidade de cada loja, mês a mês. Hoje o pagamento é marcado à mão no /admin.
create table if not exists mensalidades (
  id uuid primary key default gen_random_uuid(),
  loja_id uuid not null references lojas(id) on delete cascade,
  competencia date not null, -- 1º dia do mês cobrado
  valor_centavos int not null,
  vencimento date not null,
  pago_em timestamptz,
  forma text, -- pix, dinheiro, transferência...
  observacao text,
  -- Pra quando entrar um gateway (Asaas, Mercado Pago...): id da cobrança lá e link de pagamento
  gateway text,
  gateway_cobranca_id text,
  link_pagamento text,
  criado_em timestamptz not null default now(),
  unique (loja_id, competencia)
);
create index if not exists cartoes_indicado_por on cartoes (indicado_por) where indicado_por is not null;

-- Ninguém acessa pelo navegador: só o servidor.
alter table lojas enable row level security;
alter table atendentes enable row level security;
alter table cartoes enable row level security;
alter table presentes enable row level security;
alter table eventos enable row level security;
alter table alertas enable row level security;
alter table avisos enable row level security;
alter table mensalidades enable row level security;

-- Dá carimbo de forma atômica.
-- p_qtd: carimbos desta compra (já com promoção de horário); p_bonus: extra da 1ª compra.
create or replace function dar_carimbo(
  p_loja uuid, p_codigo text, p_atendente uuid, p_valor int,
  p_qtd int, p_bonus int, p_intervalo_min int, p_max_dia int
) returns jsonb
language plpgsql
as $$
declare
  c cartoes;
  l lojas;
  hoje int;
  primeira boolean;
  ganho int;
  novos int := 0;
begin
  select * into l from lojas where id = p_loja;
  if l.bloqueada then raise exception 'loja_bloqueada'; end if;
  select * into c from cartoes where loja_id = p_loja and codigo = p_codigo and substituido_por is null for update;
  if not found then raise exception 'cartao_nao_encontrado'; end if;
  if not c.cadastro_completo then raise exception 'cadastro_incompleto'; end if;

  if p_intervalo_min > 0 and c.ultimo_carimbo_em is not null
     and c.ultimo_carimbo_em > now() - make_interval(mins => p_intervalo_min) then
    raise exception 'carimbo_recente';
  end if;

  if p_max_dia > 0 then
    select count(*) into hoje from eventos
     where cartao_id = c.id and tipo = 'carimbo' and criado_em > date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
    if hoje >= p_max_dia then raise exception 'limite_diario'; end if;
  end if;

  primeira := c.visitas = 0;
  ganho := p_qtd + case when primeira and c.bonus_pendente then p_bonus else 0 end;

  update cartoes set
    carimbos = carimbos + ganho,
    visitas = visitas + 1,
    gasto_centavos = gasto_centavos + coalesce(p_valor, 0),
    ultimo_carimbo_em = now(),
    bonus_pendente = false
  where id = c.id returning * into c;

  insert into eventos (loja_id, cartao_id, atendente_id, tipo, quantidade, valor_centavos)
  values (p_loja, c.id, p_atendente, 'carimbo', ganho, p_valor);

  while c.carimbos >= l.carimbos_para_premio loop
    update cartoes set carimbos = carimbos - l.carimbos_para_premio where id = c.id returning * into c;
    insert into presentes (loja_id, cartao_id, tipo, descricao, valido_ate)
    values (p_loja, c.id, 'premio', l.premio, now() + make_interval(days => l.validade_premio_dias));
    novos := novos + 1;
  end loop;

  return jsonb_build_object('cartao_id', c.id, 'carimbos', c.carimbos, 'ganho', ganho, 'primeira', primeira, 'novos_premios', novos);
end;
$$;

-- Entrega um presente (uso único, dentro da validade)
create or replace function entregar_presente(p_loja uuid, p_presente uuid, p_atendente uuid)
returns jsonb
language plpgsql
as $$
declare
  p presentes;
begin
  select * into p from presentes where id = p_presente and loja_id = p_loja for update;
  if not found then raise exception 'presente_nao_encontrado'; end if;
  if p.entregue_em is not null then raise exception 'presente_ja_entregue'; end if;
  if p.valido_ate < now() then raise exception 'presente_vencido'; end if;
  update presentes set entregue_em = now(), entregue_por = p_atendente where id = p.id;
  insert into eventos (loja_id, cartao_id, atendente_id, tipo, quantidade, detalhe)
  values (p_loja, p.cartao_id, p_atendente, 'presente', 1, p.descricao);
  return jsonb_build_object('ok', true, 'descricao', p.descricao);
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function dar_carimbo(uuid, text, uuid, int, int, int, int, int) from public, anon, authenticated;
    revoke execute on function entregar_presente(uuid, uuid, uuid) from public, anon, authenticated;
  end if;
end $$;
