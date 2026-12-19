// Tela do atendente: login por PIN e leitura do QR do cartão do cliente.
import { notFound, redirect } from "next/navigation";
import { buscarLoja } from "@/lib/db";
import { conferirPin, criarSessao, encerrarSessao, temSessao } from "@/lib/sessao";
import Leitor from "./Leitor";

export const dynamic = "force-dynamic";

async function entrar(formData: FormData) {
  "use server";
  const slug = String(formData.get("slug") || "");
  const pin = String(formData.get("pin") || "");
  const loja = await buscarLoja(slug);
  if (!loja) notFound();
  if (!conferirPin(pin, loja.pin_atendente_hash)) redirect(`/atendente/${slug}?erro=1`);
  await criarSessao("atendente", slug);
  redirect(`/atendente/${slug}`);
}

async function sair(formData: FormData) {
  "use server";
  const slug = String(formData.get("slug") || "");
  await encerrarSessao("atendente", slug);
  redirect(`/atendente/${slug}`);
}

export default async function Atendente({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ erro?: string }>;
}) {
  const { slug } = await params;
  const { erro } = await searchParams;
  const loja = await buscarLoja(slug);
  if (!loja) notFound();

  if (!(await temSessao("atendente", slug))) {
    return (
      <main>
        <h1>{loja.nome}</h1>
        <p className="suave">Área do atendente</p>
        <form action={entrar} className="caixa">
          <input type="hidden" name="slug" value={slug} />
          <label htmlFor="pin">PIN do atendente</label>
          <input id="pin" name="pin" type="password" inputMode="numeric" autoComplete="off" required />
          {erro && <p className="aviso erro">PIN incorreto.</p>}
          <button type="submit">Entrar</button>
        </form>
      </main>
    );
  }

  return (
    <main>
      <h1>{loja.nome}</h1>
      <p className="suave">
        Aponte a câmera para o QR do cartão do cliente. Meta: {loja.carimbos_para_premio} carimbos = {loja.premio}.
      </p>
      <Leitor slug={slug} />
      <form action={sair}>
        <input type="hidden" name="slug" value={slug} />
        <button type="submit" className="secundario">Sair</button>
      </form>
    </main>
  );
}
