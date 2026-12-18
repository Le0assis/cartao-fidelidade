// Redireciona para o link "Salvar na Google Wallet" do cartão.
import { NextResponse } from "next/server";
import { buscarCartao, buscarLojaPorId } from "@/lib/db";
import { garantirClasse, linkSalvar, walletAtiva } from "@/lib/googleWallet";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  if (!walletAtiva()) return NextResponse.json({ erro: "Google Wallet não configurada" }, { status: 503 });
  const cartao = await buscarCartao(codigo);
  if (!cartao) return NextResponse.json({ erro: "Cartão não encontrado" }, { status: 404 });
  const loja = await buscarLojaPorId(cartao.loja_id);
  if (!loja) return NextResponse.json({ erro: "Loja não encontrada" }, { status: 404 });
  try {
    await garantirClasse(loja);
    return NextResponse.redirect(await linkSalvar(cartao, loja));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ erro: "A Google Wallet não respondeu. Tente de novo em instantes." }, { status: 502 });
  }
}
