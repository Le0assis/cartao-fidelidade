// Subdomínio por loja: sorveteriadoze.suamarca.com.br
//   /          -> portal do lojista
//   /caixa     -> app do atendente
//   /entrar    -> link da etiqueta NFC
// Sem BASE_DOMAIN configurado, tudo funciona por caminho: /portal/<loja>, /caixa/<loja>, /l/<loja>.
import { NextRequest, NextResponse } from "next/server";

// Caminhos que já são completos (links internos) passam direto
const IGNORAR = /^\/(_next|api|c\/|l\/|portal\/|caixa\/|admin|privacidade|nao-encontrado|favicon|logo-padrao|manifest|icone)/;

export function middleware(req: NextRequest) {
  const base = process.env.BASE_DOMAIN;
  if (!base) return NextResponse.next();
  const host = (req.headers.get("host") || "").split(":")[0];
  if (!host.endsWith("." + base)) return NextResponse.next();
  const slug = host.slice(0, -(base.length + 1));
  if (!slug || slug === "www" || slug === "app" || slug.includes(".")) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (IGNORAR.test(pathname)) return NextResponse.next();

  let destino: string;
  if (pathname === "/entrar") destino = `/l/${slug}`;
  else if (pathname === "/caixa" || pathname.startsWith("/caixa/")) destino = `/caixa/${slug}${pathname.slice(6)}`;
  else destino = `/portal/${slug}${pathname === "/" ? "" : pathname}`;

  const url = req.nextUrl.clone();
  url.pathname = destino;
  const cabecalhos = new Headers(req.headers);
  cabecalhos.set("x-loja-subdominio", slug);
  return NextResponse.rewrite(url, { request: { headers: cabecalhos } });
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
