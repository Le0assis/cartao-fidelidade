// Dá carimbo ou resgata prêmio. Só funciona com o atendente logado na loja.
import { NextResponse } from "next/server";
import { buscarLoja, Cartao, db } from "@/lib/db";
import { atualizarCartaoNaCarteira } from "@/lib/googleWallet";
import { temSessao } from "@/lib/sessao";

export const dynamic = "force-dynamic";

const MENSAGENS: Record<string, string> = {
  cartao_nao_encontrado: "Cartão não encontrado nesta loja.",
  carimbo_recente: "Este cartão já ganhou carimbo há poucos minutos.",
  carimbos_insuficientes: "Ainda faltam carimbos para o prêmio.",
};

export async function POST(req: Request) {
  const corpo = await req.json().catch(() => null);
  const slug = String(corpo?.slug || "");
  const codigo = String(corpo?.codigo || "").trim().toUpperCase();
  const acao = corpo?.acao === "resgate" ? "resgate" : "carimbo";

  if (!(await temSessao("atendente", slug))) {
    return NextResponse.json({ erro: "Faça login de novo com o PIN." }, { status: 401 });
  }
  const loja = await buscarLoja(slug);
  if (!loja) return NextResponse.json({ erro: "Loja não encontrada." }, { status: 404 });
  if (!/^[A-Z0-9]{6,20}$/.test(codigo)) {
    return NextResponse.json({ erro: "Esse QR não é de um cartão desta loja." }, { status: 400 });
  }

  const funcao = acao === "resgate" ? "resgatar_premio" : "dar_carimbo";
  const { data, error } = await db().rpc(funcao, { p_loja_id: loja.id, p_codigo: codigo });
  if (error) {
    const chave = Object.keys(MENSAGENS).find((k) => error.message.includes(k));
    return NextResponse.json({ erro: chave ? MENSAGENS[chave] : "Não deu certo. Tente de novo." }, { status: chave ? 409 : 500 });
  }

  const cartao = data as Cartao;
  await atualizarCartaoNaCarteira(cartao, loja);

  return NextResponse.json({
    nome: cartao.nome,
    carimbos: cartao.carimbos,
    meta: loja.carimbos_para_premio,
    premio: loja.premio,
    podeResgatar: cartao.carimbos >= loja.carimbos_para_premio,
    codigo: cartao.codigo,
    acao,
  });
}
