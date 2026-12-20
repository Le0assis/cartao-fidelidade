// Cadastro do cliente: é aqui que o NFC e o QR do balcão levam quem ainda não tem cartão.
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { buscarCartao, buscarLoja } from "@/lib/db";
import { walletAtiva } from "@/lib/googleWallet";
import { corDoTexto, limparCodigo, primeiroNome } from "@/lib/util";
import Icone from "../../../Icone";
import LojaPausada from "../../../LojaPausada";
import FormCadastro from "./FormCadastro";

export const dynamic = "force-dynamic";

export default async function Cadastro({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ref?: string }> }) {
  const { slug } = await params;
  const { ref } = await searchParams;
  const loja = await buscarLoja(slug);
  if (!loja) notFound();
  if (loja.bloqueada) return <LojaPausada nome={loja.nome} />;
  const cfg = loja.config;

  let quemIndicou: string | null = null;
  if (ref && cfg.indicacao.ativo) {
    const c = await buscarCartao(limparCodigo(ref));
    if (c && c.loja_id === loja.id && c.cadastro_completo) quemIndicou = primeiroNome(c.nome);
  }
  // A Google Carteira não existe no iPhone: lá o botão de carteira não aparece
  const iphone = /iPhone|iPad|iPod/i.test((await headers()).get("user-agent") || "");
  const bv = cfg.boasvindas;
  const chamada = !bv.ativo
    ? "Cada compra vale um carimbo."
    : bv.tipo === "carimbo"
      ? `Na 1ª compra você já ganha ${bv.carimbos} carimbo${bv.carimbos > 1 ? "s" : ""} extra${bv.carimbos > 1 ? "s" : ""}.`
      : `Na 1ª compra você ganha ${bv.presente.toLowerCase()}.`;

  return (
    <main className="pagina" style={{ paddingTop: 0 }}>
      <header className="cabeca-loja" style={{ background: loja.cor_fundo, color: corDoTexto(loja.cor_fundo), borderRadius: "0 0 4px 4px", margin: "0 -16px" }}>
        <strong>{loja.nome}</strong>
        <span>
          {loja.nome_programa}: {loja.carimbos_para_premio} carimbos = {loja.premio}
        </span>
      </header>

      <div className="passos" style={{ ["--feito" as string]: "0%" }} aria-label="Passo 1 de 3: cadastro">
        <div className="passo atual">
          <i />
          Cadastro
        </div>
        <div className="passo">
          <i />
          Cartão salvo
        </div>
        <div className="passo">
          <i />
          1ª compra
        </div>
      </div>

      <div className="pilha-p">
        <h1 style={{ fontSize: 28 }}>Seu cartão em 30 segundos</h1>
        <p className="suave">{chamada}</p>
      </div>

      {quemIndicou && (
        <p className="nota" style={{ display: "flex", gap: 10, alignItems: "center", color: "var(--tinta)" }}>
          <Icone nome="clientes" />
          <span>
            Você chegou pela indicação de <strong>{quemIndicou}</strong>.
          </span>
        </p>
      )}

      <FormCadastro
        slug={loja.slug}
        loja={loja.nome}
        pedirCpf={cfg.privacidade.pedirCpf}
        pedirAniversario={cfg.privacidade.pedirAniversario}
        carteira={walletAtiva() && !iphone}
        indicacao={quemIndicou ? ref! : null}
      />
      <p className="pequeno suave">Já tem cartão? Use o mesmo celular do cadastro: o seu cartão abre de novo, com os carimbos.</p>
    </main>
  );
}
