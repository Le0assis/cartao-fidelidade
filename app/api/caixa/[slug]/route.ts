// Ações do caixa. Só funciona com o atendente logado na loja.
import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { buscarAtendente, buscarLoja, urlBase } from "@/lib/db";
import { atualizarCartaoNaCarteira } from "@/lib/googleWallet";
import { cadastrarCliente, codigoDoErro, entregar, ErroRegra, fichaDoCliente, liberarCarimbo, MENSAGENS_ERRO } from "@/lib/regras";
import { lerSessao } from "@/lib/sessao";
import { lerReais, mostrarCodigo } from "@/lib/util";

export const dynamic = "force-dynamic";

type Corpo = { acao?: string; codigo?: string; valor?: string; presenteId?: string; nome?: string; telefone?: string; cpf?: string; aceite?: boolean };

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sessao = await lerSessao("caixa", slug);
  const atendente = sessao?.atendenteId ? await buscarAtendente(sessao.atendenteId) : null;
  if (!atendente || !atendente.ativo) return NextResponse.json({ erro: "Entre de novo com o seu PIN." }, { status: 401 });
  const loja = await buscarLoja(slug);
  if (!loja || loja.id !== atendente.loja_id) return NextResponse.json({ erro: "Loja não encontrada." }, { status: 404 });

  const corpo = (await req.json().catch(() => ({}))) as Corpo;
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
    if (corpo.acao === "cadastrar") {
      // Cadastro no balcão: o atendente digita, o cliente lê o QR e salva o cartão no celular dele
      const { cartao, reaberto } = await cadastrarCliente(
        loja,
        { nome: String(corpo.nome || ""), telefone: String(corpo.telefone || ""), cpf: String(corpo.cpf || ""), aceitou: corpo.aceite === true },
        "balcao",
      );
      if (!reaberto) await atualizarCartaoNaCarteira(cartao, loja);
      const url = `${await urlBase()}/c/${cartao.codigo}/abrir`;
      return NextResponse.json({
        codigo: cartao.codigo,
        codigoTela: mostrarCodigo(cartao.codigo),
        nome: cartao.nome,
        telefone: cartao.telefone,
        reaberto,
        url,
        qr: await QRCode.toString(url, { type: "svg", margin: 1, color: { dark: "#0d1b33", light: "#ffffff" } }),
        mensagem: `Oi, ${(cartao.nome || "").split(" ")[0]}! Aqui está seu cartão fidelidade da ${loja.nome}`,
      });
    }
    return NextResponse.json({ erro: "Ação inválida." }, { status: 400 });
  } catch (e) {
    const codigo = e instanceof ErroRegra ? e.message : codigoDoErro(e);
    if (!codigo) console.error(e);
    return NextResponse.json({ erro: codigo && MENSAGENS_ERRO[codigo] ? MENSAGENS_ERRO[codigo] : "Não deu certo. Tente de novo." }, { status: codigo ? 409 : 500 });
  }
}
