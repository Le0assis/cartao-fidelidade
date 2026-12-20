// Destino da etiqueta NFC e do QR do balcão.
// Quem já tem cartão neste celular vai direto pro cartão; quem não tem vai pro cadastro.
import { NextRequest, NextResponse } from "next/server";
import { buscarCartao, buscarCartaoPorId, buscarLoja, urlBase } from "@/lib/db";
import { nomeCookieCartao } from "@/lib/util";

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
    if (c && c.loja_id === loja.id && c.cadastro_completo) return NextResponse.redirect(`${base}/c/${c.codigo}`, 303);
  }

  // Link de indicação: /l/<loja>?ref=<código de quem indicou> segue junto pro cadastro
  const ref = req.nextUrl.searchParams.get("ref");
  return NextResponse.redirect(`${base}/l/${slug}/cadastro${ref ? `?ref=${encodeURIComponent(ref.slice(0, 12))}` : ""}`, 303);
}
