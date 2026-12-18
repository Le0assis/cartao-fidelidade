// App do atendente: entra com o PIN, lê o QR do cliente e libera carimbo ou presente.
import { notFound } from "next/navigation";
import { buscarAtendente, buscarLoja, listarAtendentes } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import Caixa from "./Caixa";
import EntrarCaixa from "./EntrarCaixa";

export const dynamic = "force-dynamic";

export default async function PaginaCaixa({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loja = await buscarLoja(slug);
  if (!loja) notFound();
  const sessao = await lerSessao("caixa", slug);
  const atendente = sessao?.atendenteId ? await buscarAtendente(sessao.atendenteId) : null;

  return (
    <div className="caixa-app">
      {atendente && atendente.ativo ? (
        <Caixa slug={slug} atendente={atendente.nome} cor={loja.cor_fundo} />
      ) : (
        <EntrarCaixa
          slug={slug}
          loja={loja.nome}
          atendentes={(await listarAtendentes(loja.id)).filter((a) => a.ativo).map((a) => ({ id: a.id, nome: a.nome }))}
        />
      )}
    </div>
  );
}
