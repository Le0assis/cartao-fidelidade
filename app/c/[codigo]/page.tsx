// Cartão do cliente na web. Funciona em qualquer celular (inclusive iPhone)
// e tem o botão de salvar na Google Carteira quando ela está configurada.
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { buscarCartao, buscarCartaoPorId, buscarLojaPorId, presentesPendentes, ultimoAviso, urlBase } from "@/lib/db";
import { walletAtiva } from "@/lib/googleWallet";
import { dataCurta, reais } from "@/lib/util";
import CartaoVisual from "../../CartaoVisual";
import Compartilhar from "../../Compartilhar";
import Icone from "../../Icone";
import LojaPausada from "../../LojaPausada";

export const dynamic = "force-dynamic";

export default async function CartaoWeb({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ ok?: string; reaberto?: string; carteira?: string }>;
}) {
  const { codigo } = await params;
  const { ok, reaberto, carteira } = await searchParams;
  const cartao = await buscarCartao(codigo.toUpperCase());
  if (!cartao) notFound();
  if (cartao.substituido_por) {
    const atual = await buscarCartaoPorId(cartao.substituido_por);
    if (atual) redirect(`/c/${atual.codigo}?reaberto=1`);
  }
  const loja = await buscarLojaPorId(cartao.loja_id);
  if (!loja) notFound();
  // Cartão sem cadastro da versão antiga: manda pro cadastro novo
  if (!cartao.cadastro_completo) redirect(`/l/${loja.slug}/cadastro`);
  if (loja.bloqueada) return <LojaPausada nome={loja.nome} />;
  const cfg = loja.config;

  const presentes = await presentesPendentes(cartao.id);
  const aviso = await ultimoAviso(loja.id);
  const base = await urlBase();
  const iphone = /iPhone|iPad|iPod/i.test((await headers()).get("user-agent") || "");
  const bonusCarimbo = cfg.boasvindas.ativo && cfg.boasvindas.tipo === "carimbo" ? cfg.boasvindas.carimbos : 0;
  const reservado = cartao.bonus_pendente && cartao.visitas === 0 && bonusCarimbo > 0;
  const { instagram, site } = cfg.links;

  return (
    <main className="pagina">
      {ok && (
        <p className="aviso aviso-ok" role="status">
          <Icone nome="ok" />
          <span>Cartão salvo! {reservado ? `Na 1ª compra você ganha +${bonusCarimbo} de boas-vindas.` : ""}</span>
        </p>
      )}
      {reaberto && <p className="aviso aviso-ok">Você já tinha um cartão aqui. Abrimos ele pra você, com os carimbos.</p>}
      {carteira === "erro" && <p className="aviso aviso-atencao">Não deu pra abrir a Google Carteira agora. Seu cartão está salvo aqui e vale do mesmo jeito.</p>}

      <CartaoVisual
        loja={loja}
        codigo={cartao.codigo}
        nome={cartao.nome}
        carimbos={cartao.carimbos}
        extra={reservado ? `+${bonusCarimbo} carimbo de boas-vindas reservado pra 1ª compra` : undefined}
      />

      {presentes.map((p) => (
        <div key={p.id} className="presente-item">
          <Icone nome="presente" />
          <div className="cresce">
            <strong>{p.descricao}</strong>
            <div className="pequeno">Vale até {dataCurta(p.valido_ate)}. Mostre o QR no caixa pra retirar.</div>
          </div>
        </div>
      ))}

      {aviso && (
        <div className="aviso-loja">
          <Icone nome="avisos" />
          <div className="pilha-p" style={{ gap: 2 }}>
            <strong>{aviso.titulo}</strong>
            <span className="pequeno suave">{aviso.texto}</span>
          </div>
        </div>
      )}

      {walletAtiva() && !iphone && (
        <a className="btn btn-carteira btn-grande btn-bloco" href={`/api/wallet/google/${cartao.codigo}`}>
          <Icone nome="carteira" />
          Salvar na Google Carteira
        </a>
      )}
      {iphone && (
        <p className="nota">
          <strong style={{ color: "var(--tinta)" }}>No iPhone:</strong> toque em Compartilhar e depois em &quot;Adicionar à Tela de Início&quot; pra ter o cartão sempre à mão.
        </p>
      )}

      {cfg.indicacao.ativo && (
        <section className="pilha" style={{ padding: "6px 2px" }}>
          <div className="pilha-p" style={{ gap: 4 }}>
            <h2>Indique um amigo</h2>
            <p className="suave pequeno">
              {cfg.indicacao.tipo === "carimbo"
                ? `Você ganha ${cfg.indicacao.carimbos} carimbo${cfg.indicacao.carimbos > 1 ? "s" : ""} quando ele fizer a 1ª compra.`
                : `A cada ${cfg.indicacao.aCada} amigos que fizerem a 1ª compra, você ganha ${cfg.indicacao.premio}.`}
            </p>
          </div>
          <Compartilhar url={`${base}/l/${loja.slug}?ref=${cartao.codigo}`} titulo={`Entra no ${loja.nome_programa} da ${loja.nome}`} />
        </section>
      )}

      {(instagram || site) && (
        <div className="links-loja">
          {instagram && (
            <a className="btn btn-secundario" href={`https://instagram.com/${instagram}`} target="_blank" rel="noreferrer">
              <Icone nome="instagram" />@{instagram}
            </a>
          )}
          {site && (
            <a className="btn btn-secundario" href={site} target="_blank" rel="noreferrer">
              <Icone nome="site" />
              Site da loja
            </a>
          )}
        </div>
      )}

      <details className="painel">
        <summary>
          <strong>Usar em outro celular</strong>
          <span className="suave pequeno" style={{ display: "block" }}>
            Mande o link do cartão pro celular novo e abra lá.
          </span>
        </summary>
        <div className="pilha">
          <Compartilhar url={`${base}/c/${cartao.codigo}/abrir`} titulo={`Meu cartão ${loja.nome_programa}`} />
          <p className="pequeno suave">
            Os carimbos são os mesmos nos dois celulares. Se perder o link, encoste no NFC do balcão no celular novo e cadastre o mesmo número: o seu cartão abre de
            novo.
          </p>
        </div>
      </details>

      <p className="pequeno suave" style={{ padding: "0 2px" }}>
        {loja.carimbos_para_premio} carimbos = {loja.premio}. O prêmio vale {loja.validade_premio_dias} dias.
        {loja.compra_minima_centavos > 0 ? ` Compra mínima de ${reais(loja.compra_minima_centavos)}.` : ""}
        {loja.endereco ? ` ${loja.endereco}.` : ""} <Link href={`/privacidade?loja=${loja.slug}`}>Regras e privacidade</Link>
      </p>
    </main>
  );
}
