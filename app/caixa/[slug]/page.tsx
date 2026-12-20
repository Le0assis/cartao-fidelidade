// App do atendente: entra com o PIN, lê o QR do cliente, libera carimbo ou presente e cadastra no balcão.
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
  if (loja.bloqueada) {
    return (
      <div className="caixa-app">
        <header className="barra-topo">
          <strong>{loja.nome}</strong>
        </header>
        <main className="pagina">
          <h1 style={{ fontSize: 26 }}>Caixa bloqueado</h1>
          <p className="suave">O cartão fidelidade desta loja está bloqueado no momento. O dono da loja recebe os detalhes no portal.</p>
        </main>
      </div>
    );
  }
  const sessao = await lerSessao("caixa", slug);
  const atendente = sessao?.atendenteId ? await buscarAtendente(sessao.atendenteId) : null;
  const logo = loja.logo_tipo ? `/api/logo/${loja.slug}` : null;

  return (
    <div className="caixa-app">
      {atendente && atendente.ativo ? (
        <Caixa slug={slug} atendente={atendente.nome} loja={loja.nome} logo={logo} pedirCpf={loja.config.privacidade.pedirCpf} />
      ) : (
        <EntrarCaixa
          slug={slug}
          loja={loja.nome}
          logo={logo}
          atendentes={(await listarAtendentes(loja.id)).filter((a) => a.ativo).map((a) => ({ id: a.id, nome: a.nome }))}
        />
      )}
    </div>
  );
}
