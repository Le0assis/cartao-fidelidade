// Destino da etiqueta NFC e do QR do balcão.
// Encostou: ganha na hora um cartão sem dados pessoais. O mesmo celular volta sempre pro mesmo cartão.
import { NextRequest, NextResponse } from "next/server";
import { buscarCartao, buscarCartaoPorId, buscarLoja, criarCartaoAnonimo, urlBase } from "@/lib/db";
import { limparCodigo, nomeCookieCartao } from "@/lib/util";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const base = await urlBase();
  const loja = await buscarLoja(slug);
  if (!loja) return NextResponse.redirect(`${base}/nao-encontrado`);

  // Cartão que este celular já tem nesta loja
  const salvo = req.cookies.get(nomeCookieCartao(slug))?.value;
  if (salvo) {
    let c = await buscarCartao(salvo);
    if (c?.substituido_por) c = await buscarCartaoPorId(c.substituido_por);
    if (c && c.loja_id === loja.id) return irPara(`${base}/c/${c.codigo}`, slug, c.codigo);
  }

  // Link de indicação: /l/<loja>?ref=<código de quem indicou>
  let indicadoPor: string | null = null;
  const ref = req.nextUrl.searchParams.get("ref");
  if (ref && loja.config.indicacao.ativo) {
    const quem = await buscarCartao(limparCodigo(ref));
    if (quem && quem.loja_id === loja.id && quem.cadastro_completo && !quem.substituido_por) indicadoPor = quem.id;
  }

  const novo = await criarCartaoAnonimo(loja.id, indicadoPor);
  return irPara(`${base}/c/${novo.codigo}?novo=1`, slug, novo.codigo);
}

function irPara(url: string, slug: string, codigo: string) {
  const r = NextResponse.redirect(url, 303);
  r.cookies.set(nomeCookieCartao(slug), codigo, {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.VERCEL),
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  return r;
}
