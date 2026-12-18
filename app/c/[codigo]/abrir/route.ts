// Link de "usar em outro celular": abre o cartão e faz este celular lembrar dele,
// pra que encostar no NFC da loja depois também caia neste cartão.
import { NextResponse } from "next/server";
import { buscarCartao, buscarCartaoPorId, buscarLojaPorId, urlBase } from "@/lib/db";
import { nomeCookieCartao } from "@/lib/util";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const base = await urlBase();
  let cartao = await buscarCartao(codigo.toUpperCase());
  if (cartao?.substituido_por) cartao = await buscarCartaoPorId(cartao.substituido_por);
  const loja = cartao ? await buscarLojaPorId(cartao.loja_id) : null;
  if (!cartao || !loja) return NextResponse.redirect(`${base}/nao-encontrado`);
  const r = NextResponse.redirect(`${base}/c/${cartao.codigo}`, 303);
  r.cookies.set(nomeCookieCartao(loja.slug), cartao.codigo, {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.VERCEL),
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  return r;
}
