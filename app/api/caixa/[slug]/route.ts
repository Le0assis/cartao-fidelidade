// Ações do caixa. Só funciona com o atendente logado na loja.
import { NextResponse } from "next/server";
import { buscarAtendente, buscarLoja } from "@/lib/db";
import { codigoDoErro, entregar, fichaDoCliente, liberarCarimbo, MENSAGENS_ERRO } from "@/lib/regras";
import { lerSessao } from "@/lib/sessao";
import { lerReais } from "@/lib/util";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sessao = await lerSessao("caixa", slug);
  const atendente = sessao?.atendenteId ? await buscarAtendente(sessao.atendenteId) : null;
  if (!atendente || !atendente.ativo) return NextResponse.json({ erro: "Entre de novo com o seu PIN." }, { status: 401 });
  const loja = await buscarLoja(slug);
  if (!loja || loja.id !== atendente.loja_id) return NextResponse.json({ erro: "Loja não encontrada." }, { status: 404 });

  const corpo = (await req.json().catch(() => ({}))) as { acao?: string; codigo?: string; valor?: string; presenteId?: string };
  try {
    if (corpo.acao === "ficha") {
      return NextResponse.json(await fichaDoCliente(loja, String(corpo.codigo || "")));
    }
    if (corpo.acao === "carimbo") {
      const r = await liberarCarimbo(loja, String(corpo.codigo || ""), atendente.id, lerReais(corpo.valor));
      return NextResponse.json({ ...r, ficha: await fichaDoCliente(loja, String(corpo.codigo || "")) });
    }
    if (corpo.acao === "presente") {
      await entregar(loja, String(corpo.presenteId || ""), atendente.id);
      return NextResponse.json({ ok: true, ficha: await fichaDoCliente(loja, String(corpo.codigo || "")) });
    }
    return NextResponse.json({ erro: "Ação inválida." }, { status: 400 });
  } catch (e) {
    const codigo = codigoDoErro(e);
    if (!codigo) console.error(e);
    return NextResponse.json({ erro: codigo ? MENSAGENS_ERRO[codigo] : "Não deu certo. Tente de novo." }, { status: codigo ? 409 : 500 });
  }
}
