"use server";
// Ações da área de testes (/admin).
import { redirect } from "next/navigation";
import {
  apagarCartao,
  apagarLoja,
  buscarCartao,
  buscarLoja,
  buscarLojaPorId,
  completarCadastro,
  criarAtendente,
  criarCartaoAnonimo,
  criarLoja,
} from "@/lib/db";
import { codigoDoErro, entregar, liberarCarimbo, MENSAGENS_ERRO, rotinaDiaria } from "@/lib/regras";
import { conferirPinAdmin, criarSessao, hashPin, podeUsarAdmin } from "@/lib/sessao";
import { corValida, gerarSlug, numero, texto } from "@/lib/util";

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
  await criarAtendente(id, texto(formData.get("atendente"), 30) || "Caixa", hashPin(pinCaixa));
  redirect(`/admin/${slug}`);
}

export async function removerLoja(formData: FormData) {
  await exigirAdmin();
  const loja = await buscarLojaPorId(String(formData.get("loja_id")));
  if (loja) await apagarLoja(loja.id);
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
  const cartao = await criarCartaoAnonimo(loja.id, null);
  try {
    await completarCadastro(cartao.id, { nome, telefone, cpfHash: null, dia: null, mes: null });
  } catch {
    await apagarCartao(cartao.id);
    redirect(`/admin/${loja.slug}?erro=telefone`);
  }
  redirect(`/admin/${loja.slug}?novo=${cartao.codigo}#cliente-${cartao.codigo}`);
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
  redirect(`/admin/${loja.slug}${aviso ? `?aviso=${encodeURIComponent(aviso)}` : ""}#cliente-${cartao.codigo}`);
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
  redirect(`/admin/${loja.slug}${aviso ? `?aviso=${encodeURIComponent(aviso)}` : ""}`);
}

export async function removerCliente(formData: FormData) {
  await exigirAdmin();
  const cartao = await buscarCartao(String(formData.get("codigo")));
  if (!cartao) redirect("/admin");
  const loja = await buscarLojaPorId(cartao.loja_id);
  await apagarCartao(cartao.id);
  redirect(`/admin/${loja?.slug ?? ""}`);
}

export async function rodarRotina(formData: FormData) {
  await exigirAdmin();
  const r = await rotinaDiaria();
  const total = r.reduce((s, x) => s + x.aniversarios + x.sumidos, 0);
  const volta = String(formData.get("volta") || "/admin");
  redirect(`${volta.startsWith("/admin") ? volta : "/admin"}?aviso=${encodeURIComponent(`Rotina diária rodou: ${total} aviso(s) gerado(s).`)}`);
}
