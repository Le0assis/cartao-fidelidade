// Redireciona para o link "Salvar na Google Carteira" do cartão.
// Se algo falhar, volta pro cartão web com um aviso (o cartão continua valendo).
import { NextResponse } from "next/server";
import { buscarCartao, buscarLojaPorId, urlBase } from "@/lib/db";
import { garantirClasse, linkSalvar, walletAtiva } from "@/lib/googleWallet";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const base = await urlBase();
  const cartao = await buscarCartao(codigo.toUpperCase());
  if (!cartao) return NextResponse.redirect(`${base}/nao-encontrado`);
  const voltar = NextResponse.redirect(`${base}/c/${cartao.codigo}?ok=1&carteira=erro`);
  if (!walletAtiva()) return voltar;
  const loja = await buscarLojaPorId(cartao.loja_id);
  if (!loja || loja.bloqueada) return NextResponse.redirect(`${base}/c/${cartao.codigo}`);
  try {
    await garantirClasse(loja);
    return NextResponse.redirect(await linkSalvar(cartao, loja));
  } catch (e) {
    console.error(e);
    return voltar;
  }
}
