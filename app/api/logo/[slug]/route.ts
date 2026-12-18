// Logo da loja (guardado no banco). Usado no cartão, nos avisos e na Google Wallet.
import { NextResponse } from "next/server";
import { lerLogo } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const logo = await lerLogo(slug);
  if (!logo?.logo_tipo || !logo.logo_base64) return NextResponse.redirect(new URL("/logo-padrao.png", req.url));
  return new NextResponse(Buffer.from(logo.logo_base64, "base64"), {
    headers: { "Content-Type": logo.logo_tipo, "Cache-Control": "public, max-age=300" },
  });
}
