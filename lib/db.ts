// Banco de dados.
// - Com DATABASE_URL (Supabase): usa o Postgres do Supabase.
// - Sem DATABASE_URL: usa um Postgres embutido (PGlite) na pasta .dados-local,
//   pra testar no computador sem criar conta nenhuma.
import fs from "node:fs";
import path from "node:path";
import { headers } from "next/headers";
import { ConfigLoja, lerConfig } from "./config";
import { novoCodigo } from "./util";

export type Loja = {
  id: string;
  slug: string;
  nome: string;
  nome_programa: string;
  cor_fundo: string;
  logo_tipo: string | null;
  carimbos_para_premio: number;
  premio: string;
  validade_premio_dias: number;
  compra_minima_centavos: number;
  endereco: string | null;
  latitude: number | null;
  longitude: number | null;
  email_contato: string | null;
  pin_dono_hash: string;
  config: ConfigLoja;
  bloqueada: boolean;
  motivo_bloqueio: string | null;
  bloqueada_em: Date | null;
  responsavel: string | null;
  telefone_responsavel: string | null;
  mensalidade_centavos: number;
  dia_vencimento: number;
  criado_em: Date;
};

export type Atendente = { id: string; loja_id: string; nome: string; pin_hash: string; ativo: boolean };

export type Cartao = {
  id: string;
  loja_id: string;
  codigo: string;
  nome: string | null;
  telefone: string | null;
  aniversario_dia: number | null;
  aniversario_mes: number | null;
  cadastro_completo: boolean;
  bonus_pendente: boolean;
  indicado_por: string | null;
  indicacoes_validas: number;
  carimbos: number;
  visitas: number;
  gasto_centavos: number;
  ultimo_carimbo_em: Date | null;
  substituido_por: string | null;
  origem: string | null;
  criado_em: Date;
};

export type Presente = {
  id: string;
  cartao_id: string;
  tipo: "premio" | "aniversario" | "indicacao" | "boasvindas" | "volta";
  descricao: string;
  valido_ate: Date;
  entregue_em: Date | null;
};

type Consulta = <T>(texto: string, parametros?: unknown[]) => Promise<T[]>;
const global_ = globalThis as unknown as { __consulta?: Promise<Consulta> };

export function modoLocal() {
  return !process.env.DATABASE_URL;
}

function lerSchema() {
  return fs.readFileSync(path.join(process.cwd(), "supabase", "schema.sql"), "utf8");
}

async function conectar(): Promise<Consulta> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    // prepare:false é necessário no pooler do Supabase (porta 6543)
    const sql = postgres(url, { prepare: false, max: 3, ssl: url.includes("localhost") ? false : "require" });
    return async <T,>(texto: string, parametros: unknown[] = []) =>
      (await sql.unsafe(texto, parametros as never[])) as unknown as T[];
  }
  if (process.env.VERCEL) {
    throw new Error("Na Vercel é preciso configurar DATABASE_URL (Postgres do Supabase).");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const banco = new PGlite(path.join(process.cwd(), ".dados-local"));
  await banco.waitReady;
  const [{ atual }] = (
    await banco.query<{ atual: boolean }>("select to_regclass('public.presentes') is not null as atual")
  ).rows;
  // banco local da versão 1: recomeça do zero
  if (!atual) await banco.exec("drop schema if exists public cascade; create schema public;");
  // O schema pode rodar de novo: cria só o que falta (colunas e tabelas novas) e atualiza as funções.
  await banco.exec(lerSchema());
  return async <T,>(texto: string, parametros: unknown[] = []) => (await banco.query<T>(texto, parametros)).rows;
}

export async function q<T = Record<string, unknown>>(texto: string, parametros: unknown[] = []): Promise<T[]> {
  if (!global_.__consulta) global_.__consulta = conectar();
  try {
    return await (await global_.__consulta)<T>(texto, parametros);
  } catch (e) {
    if (String(e).includes("DATABASE_URL")) global_.__consulta = undefined;
    throw e;
  }
}

const um = async <T,>(texto: string, p: unknown[] = []) => (await q<T>(texto, p))[0] ?? null;

// ---------- Lojas ----------

const COLUNAS_LOJA = `id, slug, nome, nome_programa, cor_fundo, logo_tipo, carimbos_para_premio, premio,
  validade_premio_dias, compra_minima_centavos, endereco, latitude, longitude, email_contato, pin_dono_hash, config,
  bloqueada, motivo_bloqueio, bloqueada_em, responsavel, telefone_responsavel, mensalidade_centavos, dia_vencimento, criado_em`;

function montarLoja(l: (Omit<Loja, "config"> & { config: unknown }) | null): Loja | null {
  return l ? { ...l, config: lerConfig(l.config) } : null;
}

export async function buscarLoja(slug: string) {
  return montarLoja(await um(`select ${COLUNAS_LOJA} from lojas where slug = $1`, [slug]));
}

export async function buscarLojaPorId(id: string) {
  return montarLoja(await um(`select ${COLUNAS_LOJA} from lojas where id = $1`, [id]));
}

export type LojaLista = {
  id: string;
  slug: string;
  nome: string;
  cor_fundo: string;
  premio: string;
  carimbos_para_premio: number;
  bloqueada: boolean;
  responsavel: string | null;
  mensalidade_centavos: number;
  dia_vencimento: number;
  criado_em: Date;
  clientes: number;
  carimbos_mes: number;
};

export async function listarLojas() {
  return q<LojaLista>(
    `select l.id, l.slug, l.nome, l.cor_fundo, l.premio, l.carimbos_para_premio, l.bloqueada, l.responsavel,
       l.mensalidade_centavos, l.dia_vencimento, l.criado_em,
       (select count(*)::int from cartoes c where c.loja_id = l.id and c.cadastro_completo and c.substituido_por is null) as clientes,
       (select coalesce(sum(quantidade), 0)::int from eventos e where e.loja_id = l.id and e.tipo = 'carimbo'
          and e.criado_em > now() - interval '30 days') as carimbos_mes
     from lojas l order by l.criado_em desc`,
  );
}

export async function criarLoja(d: { slug: string; nome: string; premio: string; carimbos: number; cor: string; pinDonoHash: string }) {
  return (await um<{ id: string }>(
    `insert into lojas (slug, nome, nome_programa, premio, carimbos_para_premio, cor_fundo, pin_dono_hash)
     values ($1, $2, $3, $4, $5, $6, $7) returning id`,
    [d.slug, d.nome, "Clube " + d.nome, d.premio, d.carimbos, d.cor, d.pinDonoHash],
  ))!;
}

const CAMPOS_LOJA = [
  "nome",
  "nome_programa",
  "cor_fundo",
  "carimbos_para_premio",
  "premio",
  "validade_premio_dias",
  "compra_minima_centavos",
  "endereco",
  "latitude",
  "longitude",
  "email_contato",
  "pin_dono_hash",
  "responsavel",
  "telefone_responsavel",
  "mensalidade_centavos",
  "dia_vencimento",
] as const;

export async function atualizarLoja(id: string, campos: Partial<Record<(typeof CAMPOS_LOJA)[number], unknown>>) {
  const chaves = Object.keys(campos).filter((k) => (CAMPOS_LOJA as readonly string[]).includes(k));
  if (!chaves.length) return;
  const sets = chaves.map((k, i) => `${k} = $${i + 2}`).join(", ");
  await q(`update lojas set ${sets} where id = $1`, [id, ...chaves.map((k) => campos[k as keyof typeof campos])]);
}

export async function salvarConfig(id: string, config: ConfigLoja) {
  await q("update lojas set config = $2::jsonb where id = $1", [id, JSON.stringify(config)]);
}

export async function salvarLogo(id: string, tipo: string | null, base64: string | null) {
  await q("update lojas set logo_tipo = $2, logo_base64 = $3 where id = $1", [id, tipo, base64]);
}

export async function lerLogo(slug: string) {
  return um<{ logo_tipo: string | null; logo_base64: string | null }>(
    "select logo_tipo, logo_base64 from lojas where slug = $1",
    [slug],
  );
}

export async function bloquearLoja(id: string, bloquear: boolean, motivo: string | null) {
  await q(
    "update lojas set bloqueada = $2, motivo_bloqueio = $3, bloqueada_em = case when $2 then now() else null end where id = $1",
    [id, bloquear, bloquear ? motivo : null],
  );
}

export async function apagarLoja(id: string) {
  await q("delete from lojas where id = $1", [id]);
}

// ---------- Atendentes ----------

export async function listarAtendentes(lojaId: string) {
  return q<Atendente & { liberacoes_mes: number }>(
    `select a.*, (select count(*)::int from eventos e where e.atendente_id = a.id
        and e.criado_em > date_trunc('month', now())) as liberacoes_mes
     from atendentes a where a.loja_id = $1 order by a.ativo desc, a.nome`,
    [lojaId],
  );
}

export async function buscarAtendente(id: string) {
  return um<Atendente>("select * from atendentes where id = $1", [id]);
}

export async function criarAtendente(lojaId: string, nome: string, pinHash: string) {
  await q("insert into atendentes (loja_id, nome, pin_hash) values ($1, $2, $3)", [lojaId, nome, pinHash]);
}

export async function atualizarAtendente(id: string, lojaId: string, campos: { pin_hash?: string; ativo?: boolean }) {
  if (campos.pin_hash) await q("update atendentes set pin_hash = $3 where id = $1 and loja_id = $2", [id, lojaId, campos.pin_hash]);
  if (campos.ativo !== undefined) await q("update atendentes set ativo = $3 where id = $1 and loja_id = $2", [id, lojaId, campos.ativo]);
}

// ---------- Cartões ----------

export type DadosCadastro = { nome: string; telefone: string; cpfHash: string | null; dia: number | null; mes: number | null };

// Cria o cartão já com o cadastro feito (NFC/QR da loja, balcão, portal ou admin).
export async function criarCartao(lojaId: string, d: DadosCadastro, indicadoPor: string | null, origem: string) {
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    try {
      return (await um<Cartao>(
        `insert into cartoes (loja_id, codigo, indicado_por, nome, telefone, cpf_hash, aniversario_dia, aniversario_mes,
           cadastro_completo, aceitou_termos_em, origem)
         values ($1, $2, $3, $4, $5, $6, $7, $8, true, now(), $9) returning *`,
        [lojaId, novoCodigo(), indicadoPor, d.nome, d.telefone, d.cpfHash, d.dia, d.mes, origem],
      ))!;
    } catch (e) {
      if (!String(e).includes("codigo")) throw e;
    }
  }
  throw new Error("Não foi possível gerar um código único.");
}

export async function buscarCartao(codigo: string) {
  return um<Cartao>("select * from cartoes where codigo = $1", [codigo]);
}

// Todos os cartões em uso da loja (com ou sem cadastro), pra atualizar na carteira.
export async function cartoesEmUso(lojaId: string) {
  return q<Cartao>("select * from cartoes where loja_id = $1 and substituido_por is null", [lojaId]);
}

export async function buscarCartaoPorId(id: string) {
  return um<Cartao>("select * from cartoes where id = $1", [id]);
}

export async function acharCartaoExistente(lojaId: string, telefone: string, cpfHash: string | null) {
  return um<Cartao>(
    `select * from cartoes where loja_id = $1 and substituido_por is null
       and (telefone = $2 or ($3::text is not null and cpf_hash = $3)) limit 1`,
    [lojaId, telefone, cpfHash],
  );
}

// ---------- Ficha do cliente (portal) ----------

export type Indicado = { nome: string | null; codigo: string; criado_em: Date; primeira_compra: Date | null };

export async function indicadosPor(cartaoId: string) {
  return q<Indicado>(
    `select c.nome, c.codigo, c.criado_em,
       (select min(e.criado_em) from eventos e where e.cartao_id = c.id and e.tipo = 'carimbo') as primeira_compra
     from cartoes c where c.indicado_por = $1 and c.substituido_por is null order by c.criado_em desc`,
    [cartaoId],
  );
}

export async function historicoCliente(cartaoId: string, limite = 8) {
  return q<{ tipo: string; quantidade: number; valor_centavos: number | null; detalhe: string | null; criado_em: Date; atendente: string | null }>(
    `select e.tipo, e.quantidade, e.valor_centavos, e.detalhe, e.criado_em, a.nome as atendente
     from eventos e left join atendentes a on a.id = e.atendente_id
     where e.cartao_id = $1 order by e.criado_em desc limit $2`,
    [cartaoId, limite],
  );
}

export async function premiosEntregues(cartaoId: string) {
  const r = await um<{ n: number }>("select count(*)::int as n from presentes where cartao_id = $1 and entregue_em is not null", [cartaoId]);
  return r?.n ?? 0;
}

export async function apagarCartao(id: string) {
  await q("delete from cartoes where id = $1", [id]);
}

export async function buscarClientePorTelefone(lojaId: string, telefone: string) {
  return um<Cartao>(
    "select * from cartoes where loja_id = $1 and telefone = $2 and substituido_por is null",
    [lojaId, telefone],
  );
}

export async function substituirCartao(antigoId: string, existenteId: string) {
  await q("update cartoes set substituido_por = $2 where id = $1", [antigoId, existenteId]);
}

export type ClienteLista = Cartao & { presentes: number };

export async function listarClientes(lojaId: string, filtro: string, busca: string, meta: number) {
  const condicoes = ["c.loja_id = $1", "c.cadastro_completo", "c.substituido_por is null"];
  const p: unknown[] = [lojaId];
  if (busca) {
    p.push(`%${busca.toLowerCase()}%`);
    condicoes.push(`(lower(c.nome) like $${p.length} or c.telefone like $${p.length} or c.codigo like upper($${p.length}))`);
  }
  if (filtro === "presente") condicoes.push("exists (select 1 from presentes x where x.cartao_id = c.id and x.entregue_em is null and x.valido_ate > now())");
  if (filtro === "quase") {
    p.push(Math.max(1, meta - 2));
    condicoes.push(`c.carimbos >= $${p.length}`);
  }
  return q<ClienteLista>(
    `select c.*, (select count(*)::int from presentes x where x.cartao_id = c.id and x.entregue_em is null and x.valido_ate > now()) as presentes
     from cartoes c where ${condicoes.join(" and ")}
     order by c.ultimo_carimbo_em desc nulls last, c.criado_em desc limit 300`,
    p,
  );
}

// Sobras do cartão anônimo da versão 2 (o cliente encostava no NFC e não terminava o cadastro)
export async function apagarCartoesIncompletos(dias: number) {
  await q("delete from cartoes where not cadastro_completo and criado_em < now() - make_interval(days => $1)", [dias]);
}

// ---------- Rotina diária ----------

export async function aniversariantes(lojaId: string, dia: number, mes: number) {
  return q<Cartao>(
    `select c.* from cartoes c where c.loja_id = $1 and c.cadastro_completo and c.substituido_por is null
       and c.aniversario_dia = $2 and c.aniversario_mes = $3
       and not exists (select 1 from presentes x where x.cartao_id = c.id and x.tipo = 'aniversario'
                       and x.criado_em > now() - interval '300 days')`,
    [lojaId, dia, mes],
  );
}

// Quem não volta há X dias e ainda não recebeu o aviso desde a última visita
export async function sumidosParaAvisar(lojaId: string, dias: number) {
  return q<Cartao>(
    `select c.* from cartoes c where c.loja_id = $1 and c.cadastro_completo and c.substituido_por is null
       and c.ultimo_carimbo_em < now() - make_interval(days => $2)
       and (c.ultimo_aviso_sumido_em is null or c.ultimo_aviso_sumido_em < c.ultimo_carimbo_em)`,
    [lojaId, dias],
  );
}

export async function marcarAvisoSumido(cartaoId: string) {
  await q("update cartoes set ultimo_aviso_sumido_em = now() where id = $1", [cartaoId]);
}

// ---------- Presentes ----------

export async function presentesPendentes(cartaoId: string) {
  return q<Presente>(
    "select * from presentes where cartao_id = $1 and entregue_em is null and valido_ate > now() order by valido_ate",
    [cartaoId],
  );
}

export async function criarPresente(lojaId: string, cartaoId: string, tipo: Presente["tipo"], descricao: string, dias: number) {
  await q(
    `insert into presentes (loja_id, cartao_id, tipo, descricao, valido_ate)
     values ($1, $2, $3, $4, now() + make_interval(days => $5))`,
    [lojaId, cartaoId, tipo, descricao, dias],
  );
}

export async function temPresenteDesde(cartaoId: string, tipo: Presente["tipo"], desdeDias: number) {
  const r = await um<{ n: number }>(
    "select count(*)::int as n from presentes where cartao_id = $1 and tipo = $2 and criado_em > now() - make_interval(days => $3)",
    [cartaoId, tipo, desdeDias],
  );
  return (r?.n ?? 0) > 0;
}

// ---------- Movimentos ----------

export async function darCarimbo(p: {
  lojaId: string;
  codigo: string;
  atendenteId: string | null;
  valor: number | null;
  qtd: number;
  bonus: number;
  intervaloMin: number;
  maxDia: number;
}) {
  const r = await um<{ r: { cartao_id: string; carimbos: number; ganho: number; primeira: boolean; novos_premios: number } }>(
    "select dar_carimbo($1, $2, $3, $4, $5, $6, $7, $8) as r",
    [p.lojaId, p.codigo, p.atendenteId, p.valor, p.qtd, p.bonus, p.intervaloMin, p.maxDia],
  );
  const v = r!.r;
  return typeof v === "string" ? JSON.parse(v) : v;
}

export async function entregarPresente(lojaId: string, presenteId: string, atendenteId: string | null) {
  await q("select entregar_presente($1, $2, $3)", [lojaId, presenteId, atendenteId]);
}

export async function registrarBonus(lojaId: string, cartaoId: string, qtd: number, detalhe: string) {
  await q("update cartoes set carimbos = carimbos + $2 where id = $1", [cartaoId, qtd]);
  await q("insert into eventos (loja_id, cartao_id, tipo, quantidade, detalhe) values ($1, $2, 'bonus', $3, $4)", [
    lojaId,
    cartaoId,
    qtd,
    detalhe,
  ]);
}

export async function bonusIndicacaoNoMes(cartaoId: string) {
  const r = await um<{ n: number }>(
    `select count(*)::int as n from eventos where cartao_id = $1 and tipo = 'bonus' and detalhe like 'Indicação%'
       and criado_em > date_trunc('month', now())`,
    [cartaoId],
  );
  return r?.n ?? 0;
}

export async function contarIndicacao(cartaoId: string) {
  return (await um<{ indicacoes_validas: number }>(
    "update cartoes set indicacoes_validas = indicacoes_validas + 1 where id = $1 returning indicacoes_validas",
    [cartaoId],
  ))!.indicacoes_validas;
}

// Se passou da meta (ex: bônus de indicação), transforma carimbos em prêmio
export async function fecharCartela(loja: Loja, cartaoId: string) {
  let c = await buscarCartaoPorId(cartaoId);
  while (c && c.carimbos >= loja.carimbos_para_premio) {
    await q("update cartoes set carimbos = carimbos - $2 where id = $1", [cartaoId, loja.carimbos_para_premio]);
    await criarPresente(loja.id, cartaoId, "premio", loja.premio, loja.validade_premio_dias);
    c = await buscarCartaoPorId(cartaoId);
  }
  return c;
}

// ---------- Alertas e avisos ----------

export async function carimbosAtendenteUltimaHora(atendenteId: string) {
  const r = await um<{ n: number }>(
    "select coalesce(sum(quantidade), 0)::int as n from eventos where atendente_id = $1 and tipo = 'carimbo' and criado_em > now() - interval '1 hour'",
    [atendenteId],
  );
  return r?.n ?? 0;
}

export async function criarAlerta(lojaId: string, titulo: string, detalhe: string) {
  const recente = await um<{ n: number }>(
    "select count(*)::int as n from alertas where loja_id = $1 and titulo = $2 and criado_em > now() - interval '1 hour'",
    [lojaId, titulo],
  );
  if ((recente?.n ?? 0) > 0) return;
  await q("insert into alertas (loja_id, titulo, detalhe) values ($1, $2, $3)", [lojaId, titulo, detalhe]);
}

export async function listarAlertas(lojaId: string, limite = 10) {
  return q<{ titulo: string; detalhe: string; criado_em: Date }>(
    "select titulo, detalhe, criado_em from alertas where loja_id = $1 order by criado_em desc limit $2",
    [lojaId, limite],
  );
}

export type Publico = "todos" | "presente" | "sumidos" | "quase";

export async function cartoesDoPublico(lojaId: string, publico: Publico, diasSumido: number, meta = 10) {
  const base = "c.loja_id = $1 and c.cadastro_completo and c.substituido_por is null";
  if (publico === "sumidos") {
    return q<Cartao>(`select c.* from cartoes c where ${base} and c.ultimo_carimbo_em < now() - make_interval(days => $2)`, [lojaId, diasSumido]);
  }
  if (publico === "quase") {
    return q<Cartao>(`select c.* from cartoes c where ${base} and c.carimbos >= $2`, [lojaId, Math.max(1, meta - 2)]);
  }
  const extra =
    publico === "presente" ? " and exists (select 1 from presentes x where x.cartao_id = c.id and x.entregue_em is null and x.valido_ate > now())" : "";
  return q<Cartao>(`select c.* from cartoes c where ${base}${extra}`, [lojaId]);
}

export async function contarPublicos(lojaId: string, diasSumido: number, meta: number) {
  return (await um<Record<Publico, number>>(
    `select
       count(*)::int as todos,
       count(*) filter (where exists (select 1 from presentes x where x.cartao_id = c.id and x.entregue_em is null and x.valido_ate > now()))::int as presente,
       count(*) filter (where c.ultimo_carimbo_em < now() - make_interval(days => $2))::int as sumidos,
       count(*) filter (where c.carimbos >= $3)::int as quase
     from cartoes c where c.loja_id = $1 and c.cadastro_completo and c.substituido_por is null`,
    [lojaId, diasSumido, Math.max(1, meta - 2)],
  ))!;
}

export async function registrarAviso(lojaId: string, titulo: string, texto: string, publico: string, pessoas: number) {
  await q("insert into avisos (loja_id, titulo, texto, publico, pessoas) values ($1, $2, $3, $4, $5)", [
    lojaId,
    titulo,
    texto,
    publico,
    pessoas,
  ]);
}

export async function listarAvisos(lojaId: string) {
  return q<{ titulo: string; texto: string; publico: string; pessoas: number; criado_em: Date }>(
    "select titulo, texto, publico, pessoas, criado_em from avisos where loja_id = $1 order by criado_em desc limit 20",
    [lojaId],
  );
}

export async function ultimoAviso(lojaId: string) {
  return um<{ titulo: string; texto: string; criado_em: Date }>(
    "select titulo, texto, criado_em from avisos where loja_id = $1 and publico = 'todos' and criado_em > now() - interval '7 days' order by criado_em desc limit 1",
    [lojaId],
  );
}

// ---------- Números do portal ----------

export async function resumoLoja(lojaId: string) {
  return (await um<{
    clientes: number;
    novos_mes: number;
    presentes: number;
    clientes_presente: number;
    vendas: number;
    ticket: number;
    voltaram: number;
    alertas_semana: number;
  }>(
    `select
       (select count(*)::int from cartoes where loja_id = $1 and cadastro_completo and substituido_por is null) as clientes,
       (select count(*)::int from cartoes where loja_id = $1 and cadastro_completo and criado_em > now() - interval '30 days') as novos_mes,
       (select count(*)::int from presentes where loja_id = $1 and entregue_em is null and valido_ate > now()) as presentes,
       (select count(distinct cartao_id)::int from presentes where loja_id = $1 and entregue_em is null and valido_ate > now()) as clientes_presente,
       (select coalesce(sum(valor_centavos), 0)::int from eventos where loja_id = $1 and tipo = 'carimbo' and criado_em > now() - interval '30 days') as vendas,
       (select coalesce(avg(valor_centavos), 0)::int from eventos where loja_id = $1 and tipo = 'carimbo' and valor_centavos > 0 and criado_em > now() - interval '30 days') as ticket,
       (select count(*)::int from cartoes where loja_id = $1 and cadastro_completo and visitas >= 2) as voltaram,
       (select count(*)::int from alertas where loja_id = $1 and criado_em > now() - interval '7 days') as alertas_semana`,
    [lojaId],
  ))!;
}

export async function carimbosPorDia(lojaId: string) {
  return q<{ dia: string; n: number }>(
    `select to_char(d, 'DD/MM') as dia,
       (select coalesce(sum(quantidade), 0)::int from eventos e where e.loja_id = $1 and e.tipo = 'carimbo'
          and (e.criado_em at time zone 'America/Sao_Paulo')::date = d) as n
     from generate_series((now() at time zone 'America/Sao_Paulo')::date - 13, (now() at time zone 'America/Sao_Paulo')::date, interval '1 day') as g(d)
     order by d`,
    [lojaId],
  );
}

export async function ultimasLiberacoes(lojaId: string, limite = 8) {
  return q<{ tipo: string; quantidade: number; valor_centavos: number | null; detalhe: string | null; criado_em: Date; nome: string | null; atendente: string | null }>(
    `select e.tipo, e.quantidade, e.valor_centavos, e.detalhe, e.criado_em, c.nome, a.nome as atendente
     from eventos e join cartoes c on c.id = e.cartao_id left join atendentes a on a.id = e.atendente_id
     where e.loja_id = $1 order by e.criado_em desc limit $2`,
    [lojaId, limite],
  );
}

// ---------- Mensalidades (área do administrador) ----------

export type Mensalidade = {
  id: string;
  loja_id: string;
  competencia: Date | string;
  valor_centavos: number;
  vencimento: Date | string;
  pago_em: Date | null;
  forma: string | null;
  observacao: string | null;
  link_pagamento: string | null;
};

// Garante a cobrança do mês atual de cada loja ativa com mensalidade definida.
export async function gerarMensalidadesDoMes() {
  await q(
    `insert into mensalidades (loja_id, competencia, valor_centavos, vencimento)
     select l.id, date_trunc('month', now() at time zone 'America/Sao_Paulo')::date, l.mensalidade_centavos,
            date_trunc('month', now() at time zone 'America/Sao_Paulo')::date + (least(greatest(l.dia_vencimento, 1), 28) - 1)
     from lojas l where l.mensalidade_centavos > 0 and not l.bloqueada
     on conflict (loja_id, competencia) do nothing`,
  );
}

export async function listarMensalidades(lojaId: string) {
  return q<Mensalidade>(
    "select * from mensalidades where loja_id = $1 order by competencia desc limit 24",
    [lojaId],
  );
}

// Situação da mensalidade do mês atual de todas as lojas (pra lista do admin)
export async function mensalidadesDoMes() {
  return q<Mensalidade>(
    "select * from mensalidades where competencia = date_trunc('month', now() at time zone 'America/Sao_Paulo')::date",
  );
}

export async function resumoMensalidades() {
  return (await um<{ previsto: number; recebido: number; atrasado: number; lojas_atrasadas: number }>(
    `select
       coalesce(sum(valor_centavos) filter (where competencia = date_trunc('month', now() at time zone 'America/Sao_Paulo')::date), 0)::int as previsto,
       coalesce(sum(valor_centavos) filter (where pago_em is not null
         and competencia = date_trunc('month', now() at time zone 'America/Sao_Paulo')::date), 0)::int as recebido,
       coalesce(sum(valor_centavos) filter (where pago_em is null and vencimento < (now() at time zone 'America/Sao_Paulo')::date), 0)::int as atrasado,
       count(distinct loja_id) filter (where pago_em is null and vencimento < (now() at time zone 'America/Sao_Paulo')::date)::int as lojas_atrasadas
     from mensalidades`,
  ))!;
}

export async function lojasComAtraso() {
  return (await q<{ loja_id: string }>(
    "select distinct loja_id from mensalidades where pago_em is null and vencimento < (now() at time zone 'America/Sao_Paulo')::date",
  )).map((r) => r.loja_id);
}

export async function criarMensalidade(lojaId: string, competencia: string, valor: number, vencimento: string) {
  await q(
    `insert into mensalidades (loja_id, competencia, valor_centavos, vencimento) values ($1, $2::date, $3, $4::date)
     on conflict (loja_id, competencia) do update set valor_centavos = excluded.valor_centavos, vencimento = excluded.vencimento`,
    [lojaId, competencia, valor, vencimento],
  );
}

export async function marcarMensalidade(id: string, lojaId: string, paga: boolean, forma: string | null) {
  await q(
    "update mensalidades set pago_em = case when $3 then now() else null end, forma = case when $3 then $4 else null end where id = $1 and loja_id = $2",
    [id, lojaId, paga, forma],
  );
}

export async function apagarMensalidade(id: string, lojaId: string) {
  await q("delete from mensalidades where id = $1 and loja_id = $2 and pago_em is null", [id, lojaId]);
}

// ---------- Endereço do site ----------

// Usa APP_URL se existir; senão, o endereço pelo qual a página foi aberta
export async function urlBase(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto.split(",")[0]}://${host.split(",")[0]}`;
}

export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}
