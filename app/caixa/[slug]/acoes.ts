"use server";
import { redirect } from "next/navigation";
import { buscarAtendente, buscarLoja } from "@/lib/db";
import { conferirPin, criarSessao, encerrarSessao } from "@/lib/sessao";

export async function entrarCaixa(slug: string, atendenteId: string, pin: string): Promise<{ erro: string }> {
  const loja = await buscarLoja(slug);
  const a = await buscarAtendente(atendenteId);
  if (!loja || !a || a.loja_id !== loja.id || !a.ativo || !conferirPin(pin, a.pin_hash)) {
    await new Promise((r) => setTimeout(r, 800)); // freia quem tenta adivinhar
    return { erro: "PIN incorreto." };
  }
  await criarSessao("caixa", slug, a.id);
  redirect(`/caixa/${slug}`);
}

export async function sairCaixa(slug: string) {
  await encerrarSessao("caixa", slug);
  redirect(`/caixa/${slug}`);
}
