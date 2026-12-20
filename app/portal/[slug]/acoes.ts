"use server";
// Ações do portal do lojista. Todas exigem o login do dono da loja.
import { redirect } from "next/navigation";
import { ConfigLoja, lerConfig, RegraHorario } from "@/lib/config";
import {
  apagarCartao,
  atualizarAtendente,
  atualizarLoja,
  buscarAtendente,
  buscarClientePorTelefone,
  buscarLoja,
  criarAtendente,
  Loja,
  Publico,
  salvarConfig,
  salvarLogo,
} from "@/lib/db";
import { after } from "next/server";
import { atualizarCartaoNaCarteira, atualizarTodosNaCarteira, sincronizarClasse, walletAtiva } from "@/lib/googleWallet";
import { cadastrarCliente, codigoDoErro, enviarAviso, ErroRegra } from "@/lib/regras";
import { conferirPin, criarSessao, encerrarSessao, hashPin, lerSessao } from "@/lib/sessao";
import { corValida, lerReais, numero, siteValido, texto, usuarioInstagram } from "@/lib/util";

type Destino = { aba?: string; secao?: string; ok?: string; erro?: string; cadastrar?: string; novo?: string; publico?: string };

function ir(slug: string, d: Destino): never {
  const p = new URLSearchParams(Object.entries(d).filter(([, v]) => v) as [string, string][]);
  redirect(`/portal/${slug}${p.size ? `?${p}` : ""}`);
}

async function exigirDono(formData: FormData): Promise<Loja> {
  const slug = texto(formData.get("slug"), 40);
  const loja = await buscarLoja(slug);
  if (!loja) redirect("/");
  if (!(await lerSessao("dono", slug))) ir(slug, {});
  return loja;
}

async function sincronizarSeAtiva(loja: Loja) {
  if (!walletAtiva()) return;
  const atual = await buscarLoja(loja.slug);
  if (atual) await sincronizarClasse(atual).catch((e) => console.error("Wallet:", e));
}

async function atualizarTodosSeAtiva(slug: string) {
  if (!walletAtiva()) return;
  const atual = await buscarLoja(slug);
  if (atual) await atualizarTodosNaCarteira(atual).catch((e) => console.error("Wallet:", e));
}

export async function entrarPortal(formData: FormData) {
  const slug = texto(formData.get("slug"), 40);
  const loja = await buscarLoja(slug);
  if (!loja) redirect("/");
  if (!conferirPin(String(formData.get("pin") || ""), loja.pin_dono_hash)) {
    await new Promise((r) => setTimeout(r, 800));
    ir(slug, { erro: "pin" });
  }
  await criarSessao("dono", slug);
  ir(slug, {});
}

export async function sairPortal(formData: FormData) {
  const slug = texto(formData.get("slug"), 40);
  await encerrarSessao("dono", slug);
  ir(slug, {});
}

// ---------- Aba Clientes ----------

// Cadastro no balcão pelo portal: depois mostra o QR do cartão pro cliente ler
export async function cadastrarNoBalcao(formData: FormData) {
  const loja = await exigirDono(formData);
  let codigo = "";
  let reaberto = false;
  let erro = "";
  try {
    const r = await cadastrarCliente(
      loja,
      {
        nome: texto(formData.get("nome"), 60),
        telefone: texto(formData.get("telefone"), 20),
        cpf: texto(formData.get("cpf"), 20),
        aceitou: formData.get("aceite") === "on",
      },
      "portal",
    );
    codigo = r.cartao.codigo;
    reaberto = r.reaberto;
    if (!reaberto) await atualizarCartaoNaCarteira(r.cartao, loja);
  } catch (e) {
    erro = (e instanceof ErroRegra ? e.message : codigoDoErro(e)) || "falhou";
    if (!(e instanceof ErroRegra)) console.error(e);
  }
  if (erro) ir(loja.slug, { aba: "clientes", cadastrar: "1", erro });
  ir(loja.slug, { aba: "clientes", novo: codigo, ok: reaberto ? "reaberto" : "" });
}

// ---------- Aba Cartão ----------

export async function salvarCartao(formData: FormData) {
  const loja = await exigirDono(formData);
  const cor = String(formData.get("cor") || "");
  await atualizarLoja(loja.id, {
    nome_programa: texto(formData.get("nome_programa"), 40) || loja.nome_programa,
    premio: texto(formData.get("premio"), 60) || loja.premio,
    carimbos_para_premio: numero(formData.get("meta"), 2, 20, loja.carimbos_para_premio),
    validade_premio_dias: numero(formData.get("validade"), 1, 365, loja.validade_premio_dias),
    compra_minima_centavos: lerReais(String(formData.get("compra_minima") || "")) ?? 0,
    cor_fundo: corValida(cor) ? cor : loja.cor_fundo,
  });
  const cfg = loja.config;
  cfg.links.instagram = usuarioInstagram(texto(formData.get("instagram"), 120));
  cfg.links.site = siteValido(texto(formData.get("site"), 200));
  await salvarConfig(loja.id, cfg);

  const arquivo = formData.get("logo");
  if (arquivo instanceof File && arquivo.size > 0) {
    if (arquivo.size > 400_000 || !["image/png", "image/jpeg", "image/webp"].includes(arquivo.type)) {
      ir(loja.slug, { aba: "cartao", secao: "cartao", erro: "logo" });
    }
    await salvarLogo(loja.id, arquivo.type, Buffer.from(await arquivo.arrayBuffer()).toString("base64"));
  }
  // Promoção, visual ou links mudaram: atualiza também os cartões que os clientes já salvaram.
  // Roda depois da resposta, pra o portal não ficar esperando.
  after(() => atualizarTodosSeAtiva(loja.slug));
  ir(loja.slug, { aba: "cartao", secao: "cartao", ok: "1" });
}

const SECOES_COM_SWITCH = ["boasvindas", "aniversario", "sumidos", "indicacao", "horarios", "fraude"] as const;
type SecaoSwitch = (typeof SECOES_COM_SWITCH)[number];

export async function alternarSecao(formData: FormData) {
  const loja = await exigirDono(formData);
  const secao = String(formData.get("secao")) as SecaoSwitch;
  if (!SECOES_COM_SWITCH.includes(secao)) ir(loja.slug, { aba: "cartao" });
  const cfg = loja.config;
  cfg[secao].ativo = !cfg[secao].ativo;
  await salvarConfig(loja.id, cfg);
  ir(loja.slug, { aba: "cartao", secao });
}

export async function salvarSecao(formData: FormData) {
  const loja = await exigirDono(formData);
  const secao = String(formData.get("secao"));
  const cfg: ConfigLoja = loja.config;
  const t = (k: string, max = 120) => texto(formData.get(k), max);

  switch (secao) {
    case "boasvindas":
      cfg.boasvindas.tipo = formData.get("tipo") === "presente" ? "presente" : "carimbo";
      cfg.boasvindas.carimbos = numero(formData.get("carimbos"), 1, 5, cfg.boasvindas.carimbos);
      cfg.boasvindas.presente = t("presente", 60) || cfg.boasvindas.presente;
      cfg.boasvindas.titulo = t("titulo", 60) || cfg.boasvindas.titulo;
      cfg.boasvindas.texto = t("texto", 200) || cfg.boasvindas.texto;
      break;
    case "aniversario":
      cfg.aniversario.presente = t("presente", 60) || cfg.aniversario.presente;
      cfg.aniversario.validadeDias = numero(formData.get("validade"), 1, 60, cfg.aniversario.validadeDias);
      cfg.aniversario.titulo = t("titulo", 60) || cfg.aniversario.titulo;
      cfg.aniversario.texto = t("texto", 200) || cfg.aniversario.texto;
      break;
    case "sumidos":
      cfg.sumidos.dias = [15, 30, 45, 60].includes(Number(formData.get("dias"))) ? Number(formData.get("dias")) : cfg.sumidos.dias;
      cfg.sumidos.beneficio = t("beneficio", 60);
      cfg.sumidos.titulo = t("titulo", 60) || cfg.sumidos.titulo;
      cfg.sumidos.texto = t("texto", 200) || cfg.sumidos.texto;
      break;
    case "indicacao":
      cfg.indicacao.tipo = formData.get("tipo") === "parte" ? "parte" : "carimbo";
      cfg.indicacao.carimbos = numero(formData.get("carimbos"), 1, 5, cfg.indicacao.carimbos);
      cfg.indicacao.aCada = numero(formData.get("a_cada"), 1, 20, cfg.indicacao.aCada);
      cfg.indicacao.premio = t("premio", 60) || cfg.indicacao.premio;
      cfg.indicacao.limiteMes = numero(formData.get("limite"), 1, 50, cfg.indicacao.limiteMes);
      break;
    case "horarios": {
      const dias = formData.getAll("dias").map(Number).filter((d) => d >= 0 && d <= 6);
      const de = String(formData.get("de") || "");
      const ate = String(formData.get("ate") || "");
      if (!dias.length || !/^\d\d:\d\d$/.test(de) || !/^\d\d:\d\d$/.test(ate) || de >= ate) {
        ir(loja.slug, { aba: "cartao", secao, erro: "horario" });
      }
      const regra: RegraHorario = { dias, de, ate, tipo: formData.get("tipo") === "mais1" ? "mais1" : "dobro" };
      cfg.horarios.regras = [...cfg.horarios.regras, regra].slice(0, 10);
      cfg.horarios.ativo = true;
      break;
    }
    case "fraude":
      cfg.fraude.maxDia = numero(formData.get("max_dia"), 0, 20, cfg.fraude.maxDia);
      cfg.fraude.intervaloMin = numero(formData.get("intervalo"), 0, 240, cfg.fraude.intervaloMin);
      cfg.fraude.maxHoraAtendente = numero(formData.get("max_hora"), 0, 500, cfg.fraude.maxHoraAtendente);
      cfg.fraude.alertaAbaixoCentavos = lerReais(String(formData.get("abaixo") || "")) ?? 0;
      break;
    case "privacidade":
      cfg.privacidade.pedirCpf = formData.get("pedirCpf") === "on";
      cfg.privacidade.pedirAniversario = formData.get("pedirAniversario") === "on";
      await atualizarLoja(loja.id, { email_contato: t("email", 120) || null });
      break;
    default:
      ir(loja.slug, { aba: "cartao" });
  }
  await salvarConfig(loja.id, lerConfig(cfg));
  ir(loja.slug, { aba: "cartao", secao, ok: "1" });
}

export async function removerRegraHorario(formData: FormData) {
  const loja = await exigirDono(formData);
  const i = Number(formData.get("indice"));
  const cfg = loja.config;
  cfg.horarios.regras = cfg.horarios.regras.filter((_, j) => j !== i);
  await salvarConfig(loja.id, cfg);
  ir(loja.slug, { aba: "cartao", secao: "horarios" });
}

export async function apagarDadosCliente(formData: FormData) {
  const loja = await exigirDono(formData);
  const telefone = String(formData.get("telefone") || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  const cliente = telefone ? await buscarClientePorTelefone(loja.id, telefone) : null;
  if (!cliente || formData.get("confirmar") !== "on") ir(loja.slug, { aba: "cartao", secao: "privacidade", erro: "apagar" });
  await apagarCartao(cliente.id);
  ir(loja.slug, { aba: "cartao", secao: "privacidade", ok: "apagado" });
}

// ---------- Aba Avisos ----------

export async function salvarProximidade(formData: FormData) {
  const loja = await exigirDono(formData);
  const coord = (k: string, lim: number) => {
    const v = Number(String(formData.get(k) || "").replace(",", "."));
    return String(formData.get(k) || "").trim() && Number.isFinite(v) && Math.abs(v) <= lim ? v : null;
  };
  // Aceita "-23.55, -46.63" colado do Google Maps no campo de latitude
  let lat = coord("latitude", 90);
  let lng = coord("longitude", 180);
  const colado = String(formData.get("latitude") || "").match(/(-?\d+[.,]\d+)\s*[,;]\s*(-?\d+[.,]\d+)/);
  if (colado) {
    lat = Number(colado[1].replace(",", "."));
    lng = Number(colado[2].replace(",", "."));
  }
  await atualizarLoja(loja.id, { endereco: texto(formData.get("endereco"), 120) || null, latitude: lat, longitude: lng });
  const cfg = loja.config;
  cfg.proximidade.ativo = formData.get("ativo") === "on";
  cfg.proximidade.raio = [200, 500, 1000, 2000].includes(Number(formData.get("raio"))) ? Number(formData.get("raio")) : cfg.proximidade.raio;
  cfg.proximidade.mensagem = texto(formData.get("mensagem"), 120) || cfg.proximidade.mensagem;
  await salvarConfig(loja.id, cfg);
  await sincronizarSeAtiva(loja);
  ir(loja.slug, { aba: "avisos", ok: "prox" });
}

export async function enviarAvisoAgora(formData: FormData) {
  const loja = await exigirDono(formData);
  const titulo = texto(formData.get("titulo"), 60);
  const msg = texto(formData.get("texto"), 200);
  const publico = (["todos", "presente", "sumidos", "quase"].includes(String(formData.get("publico"))) ? formData.get("publico") : "todos") as Publico;
  if (!titulo || !msg) ir(loja.slug, { aba: "avisos", erro: "aviso", publico });
  const r = await enviarAviso(loja, titulo, msg, publico);
  ir(loja.slug, { aba: "avisos", ok: `enviado-${r.pessoas}` });
}

export async function sincronizarWallet(formData: FormData) {
  const loja = await exigirDono(formData);
  try {
    await sincronizarClasse(loja);
  } catch (e) {
    console.error(e);
    ir(loja.slug, { aba: "avisos", erro: "wallet" });
  }
  // A loja respondeu; os cartões dos clientes vão sendo atualizados depois da resposta
  after(() => atualizarTodosSeAtiva(loja.slug));
  ir(loja.slug, { aba: "avisos", ok: "wallet" });
}

// ---------- Aba Equipe ----------

function pinValido(pin: string) {
  return /^\d{4}$/.test(pin);
}

export async function novoAtendente(formData: FormData) {
  const loja = await exigirDono(formData);
  const nome = texto(formData.get("nome"), 30);
  const pin = String(formData.get("pin") || "");
  if (!nome || !pinValido(pin)) ir(loja.slug, { aba: "equipe", erro: "atendente" });
  await criarAtendente(loja.id, nome, hashPin(pin));
  ir(loja.slug, { aba: "equipe", ok: "atendente" });
}

export async function alterarAtendente(formData: FormData) {
  const loja = await exigirDono(formData);
  const a = await buscarAtendente(String(formData.get("id")));
  if (!a || a.loja_id !== loja.id) ir(loja.slug, { aba: "equipe" });
  if (formData.get("acao") === "alternar") await atualizarAtendente(a.id, loja.id, { ativo: !a.ativo });
  if (formData.get("acao") === "pin") {
    const pin = String(formData.get("pin") || "");
    if (!pinValido(pin)) ir(loja.slug, { aba: "equipe", erro: "pin4" });
    await atualizarAtendente(a.id, loja.id, { pin_hash: hashPin(pin) });
  }
  ir(loja.slug, { aba: "equipe", ok: "salvo" });
}

export async function trocarPinDono(formData: FormData) {
  const loja = await exigirDono(formData);
  const atual = String(formData.get("atual") || "");
  const novo = String(formData.get("novo") || "");
  if (!conferirPin(atual, loja.pin_dono_hash)) ir(loja.slug, { aba: "equipe", erro: "pinatual" });
  if (!/^\d{4,8}$/.test(novo)) ir(loja.slug, { aba: "equipe", erro: "pinnovo" });
  await atualizarLoja(loja.id, { pin_dono_hash: hashPin(novo) });
  ir(loja.slug, { aba: "equipe", ok: "pindono" });
}
