"use server";
// Ações da área de testes (/admin).
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  apagarCartao,
  apagarLoja,
  apagarMensalidade,
  atualizarLoja,
  bloquearLoja,
  buscarCartao,
  buscarLoja,
  buscarLojaPorId,
  criarAtendente,
  criarCartao,
  criarLoja,
  criarMensalidade,
  marcarMensalidade,
} from "@/lib/db";
import { atualizarTodosNaCarteira, walletAtiva } from "@/lib/googleWallet";
import { codigoDoErro, entregar, liberarCarimbo, MENSAGENS_ERRO, rotinaDiaria } from "@/lib/regras";
import { conferirPinAdmin, criarSessao, hashPin, podeUsarAdmin } from "@/lib/sessao";
import { corValida, gerarSlug, lerReais, numero, texto } from "@/lib/util";

async function exigirAdmin() {
  if (!(await podeUsarAdmin())) redirect("/admin");
}

export async function entrarAdmin(formData: FormData) {
  if (!conferirPinAdmin(String(formData.get("pin") || ""))) redirect("/admin?erro=1");
  await criarSessao("admin", "geral");
  redirect("/admin");
}

export async function novaLoja(formData: FormData) {
  await exigirAdmin();
  const nome = texto(formData.get("nome"), 50) || "Sorveteria Teste";
  const premio = texto(formData.get("premio"), 60) || "1 sorvete grátis";
  const meta = numero(formData.get("meta"), 2, 20, 10);
  const cor = corValida(String(formData.get("cor"))) ? String(formData.get("cor")) : "#e11d48";
  const pinDono = String(formData.get("pin_dono") || "").replace(/\D/g, "") || "1234";
  const pinDigitado = String(formData.get("pin_caixa") || "").replace(/\D/g, "");
  const pinCaixa = pinDigitado.length === 4 ? pinDigitado : "1234";

  let slug = gerarSlug(nome);
  for (let i = 2; await buscarLoja(slug); i++) slug = `${gerarSlug(nome)}-${i}`;
  const { id } = await criarLoja({ slug, nome, premio, carimbos: meta, cor, pinDonoHash: hashPin(pinDono) });
  await atualizarLoja(id, {
    responsavel: texto(formData.get("responsavel"), 60) || null,
    mensalidade_centavos: lerReais(String(formData.get("mensalidade") || "")) ?? 0,
    dia_vencimento: numero(formData.get("dia"), 1, 28, 10),
  });
  await criarAtendente(id, texto(formData.get("atendente"), 30) || "Caixa", hashPin(pinCaixa));
  redirect(`/admin/${slug}`);
}

export async function removerLoja(formData: FormData) {
  await exigirAdmin();
  const loja = await buscarLojaPorId(String(formData.get("loja_id")));
  if (loja && formData.get("confirmar") === "on") await apagarLoja(loja.id);
  redirect("/admin");
}

// Cliente de teste já com cadastro concluído (pula o NFC e o formulário)
export async function novoCliente(formData: FormData) {
  await exigirAdmin();
  const loja = await buscarLojaPorId(String(formData.get("loja_id")));
  if (!loja) redirect("/admin");
  const nome = texto(formData.get("nome"), 60) || `Cliente ${Math.floor(Math.random() * 900 + 100)}`;
  let telefone = String(formData.get("telefone") || "").replace(/\D/g, "");
  if (telefone.length < 10) telefone = `119${Math.floor(Math.random() * 1e8).toString().padStart(8, "0")}`;
  let codigo = "";
  try {
    codigo = (await criarCartao(loja.id, { nome, telefone, cpfHash: null, dia: null, mes: null }, null, "admin")).codigo;
  } catch {
    redirect(`/admin/${loja.slug}?aba=testes&erro=telefone`);
  }
  redirect(`/admin/${loja.slug}?aba=testes&novo=${codigo}#cliente-${codigo}`);
}

export async function carimboTeste(formData: FormData) {
  await exigirAdmin();
  const cartao = await buscarCartao(String(formData.get("codigo")));
  const loja = cartao ? await buscarLojaPorId(cartao.loja_id) : null;
  if (!cartao || !loja) redirect("/admin");
  let aviso = "";
  try {
    // Na área de testes os limites antifraude não se aplicam
    await liberarCarimbo(loja, cartao.codigo, null, null, { semLimites: true });
  } catch (e) {
    const c = codigoDoErro(e);
    aviso = c ? MENSAGENS_ERRO[c] : "Não deu certo.";
    if (!c) console.error(e);
  }
  redirect(`/admin/${loja.slug}?aba=testes${aviso ? `&aviso=${encodeURIComponent(aviso)}` : ""}#cliente-${cartao.codigo}`);
}

export async function presenteTeste(formData: FormData) {
  await exigirAdmin();
  const loja = await buscarLojaPorId(String(formData.get("loja_id")));
  if (!loja) redirect("/admin");
  let aviso = "";
  try {
    await entregar(loja, String(formData.get("presente_id")), null);
  } catch (e) {
    const c = codigoDoErro(e);
    aviso = c ? MENSAGENS_ERRO[c] : "Não deu certo.";
  }
  redirect(`/admin/${loja.slug}?aba=testes${aviso ? `&aviso=${encodeURIComponent(aviso)}` : ""}`);
}

export async function removerCliente(formData: FormData) {
  await exigirAdmin();
  const cartao = await buscarCartao(String(formData.get("codigo")));
  if (!cartao) redirect("/admin");
  const loja = await buscarLojaPorId(cartao.loja_id);
  await apagarCartao(cartao.id);
  redirect(`/admin/${loja?.slug ?? ""}?aba=testes`);
}

export async function rodarRotina(formData: FormData) {
  await exigirAdmin();
  const r = await rotinaDiaria();
  const total = r.reduce((s, x) => s + x.aniversarios + x.sumidos, 0);
  const volta = String(formData.get("volta") || "/admin");
  redirect(`${volta.startsWith("/admin") ? volta : "/admin"}?aviso=${encodeURIComponent(`Rotina diária rodou: ${total} aviso(s) gerado(s).`)}`);
}

// ---------- Gerência de cada loja ----------

async function lojaDoForm(formData: FormData) {
  await exigirAdmin();
  const loja = await buscarLojaPorId(String(formData.get("loja_id")));
  if (!loja) redirect("/admin");
  return loja;
}

export async function editarLoja(formData: FormData) {
  const loja = await lojaDoForm(formData);
  const cor = String(formData.get("cor") || "");
  await atualizarLoja(loja.id, {
    nome: texto(formData.get("nome"), 50) || loja.nome,
    responsavel: texto(formData.get("responsavel"), 60) || null,
    telefone_responsavel: String(formData.get("telefone_responsavel") || "").replace(/\D/g, "").slice(0, 13) || null,
    email_contato: texto(formData.get("email"), 120) || null,
    premio: texto(formData.get("premio"), 60) || loja.premio,
    carimbos_para_premio: numero(formData.get("meta"), 2, 20, loja.carimbos_para_premio),
    cor_fundo: corValida(cor) ? cor : loja.cor_fundo,
  });
  const pin = String(formData.get("pin_dono") || "");
  if (pin) {
    if (!/^\d{4,8}$/.test(pin)) redirect(`/admin/${loja.slug}?aba=dados&erro=pin`);
    await atualizarLoja(loja.id, { pin_dono_hash: hashPin(pin) });
  }
  // Nome, prêmio ou cor mudaram: atualiza os cartões já salvos na carteira, depois da resposta
  if (walletAtiva()) after(async () => {
    const atual = await buscarLojaPorId(loja.id);
    if (atual) await atualizarTodosNaCarteira(atual).catch((e) => console.error("Wallet:", e));
  });
  redirect(`/admin/${loja.slug}?aba=dados&ok=1`);
}

export async function alternarBloqueio(formData: FormData) {
  const loja = await lojaDoForm(formData);
  await bloquearLoja(loja.id, !loja.bloqueada, texto(formData.get("motivo"), 120) || "Mensalidade em atraso");
  redirect(`/admin/${loja.slug}?aba=${texto(formData.get("aba"), 20) || "dados"}&ok=${loja.bloqueada ? "desbloqueada" : "bloqueada"}`);
}

export async function salvarPlano(formData: FormData) {
  const loja = await lojaDoForm(formData);
  await atualizarLoja(loja.id, {
    mensalidade_centavos: lerReais(String(formData.get("valor") || "")) ?? 0,
    dia_vencimento: numero(formData.get("dia"), 1, 28, loja.dia_vencimento),
  });
  redirect(`/admin/${loja.slug}?aba=mensalidade&ok=plano`);
}

export async function lancarMensalidade(formData: FormData) {
  const loja = await lojaDoForm(formData);
  const mes = String(formData.get("mes") || "");
  const valor = lerReais(String(formData.get("valor") || ""));
  if (!/^\d{4}-\d{2}$/.test(mes) || !valor) redirect(`/admin/${loja.slug}?aba=mensalidade&erro=lancar`);
  const dia = String(Math.min(28, Math.max(1, loja.dia_vencimento))).padStart(2, "0");
  await criarMensalidade(loja.id, `${mes}-01`, valor, `${mes}-${dia}`);
  redirect(`/admin/${loja.slug}?aba=mensalidade&ok=lancada`);
}

export async function pagarMensalidade(formData: FormData) {
  const loja = await lojaDoForm(formData);
  const paga = formData.get("paga") === "1";
  await marcarMensalidade(String(formData.get("id")), loja.id, paga, texto(formData.get("forma"), 30) || null);
  redirect(`/admin/${loja.slug}?aba=mensalidade&ok=${paga ? "paga" : "desfeita"}`);
}

export async function removerMensalidade(formData: FormData) {
  const loja = await lojaDoForm(formData);
  await apagarMensalidade(String(formData.get("id")), loja.id);
  redirect(`/admin/${loja.slug}?aba=mensalidade`);
}
