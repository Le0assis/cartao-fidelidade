// Rotina diária: presente de aniversário, aviso pra quem sumiu e limpeza dos cartões sem cadastro.
// A Vercel chama este endereço todo dia (vercel.json) mandando o CRON_SECRET.
import { NextResponse } from "next/server";
import { rotinaDiaria } from "@/lib/regras";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, lojas: await rotinaDiaria() });
}
