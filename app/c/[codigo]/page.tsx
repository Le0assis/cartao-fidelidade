// Cartão do cliente na web. Funciona em qualquer celular (inclusive iPhone)
// e tem o botão de salvar na Google Wallet quando ela está configurada.
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buscarCartao, buscarCartaoPorId, buscarLojaPorId, presentesPendentes, ultimoAviso, urlBase } from "@/lib/db";
import { walletAtiva } from "@/lib/googleWallet";
import { dataCurta } from "@/lib/util";
import CartaoVisual from "../../CartaoVisual";
import Compartilhar from "../../Compartilhar";

export const dynamic = "force-dynamic";

export default async function CartaoWeb({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ novo?: string; ok?: string; reaberto?: string }>;
}) {
  const { codigo } = await params;
  const { novo, ok, reaberto } = await searchParams;
  const cartao = await buscarCartao(codigo.toUpperCase());
  if (!cartao) notFound();
  if (cartao.substituido_por) {
    const atual = await buscarCartaoPorId(cartao.substituido_por);
    if (atual) redirect(`/c/${atual.codigo}?reaberto=1`);
  }
  const loja = await buscarLojaPorId(cartao.loja_id);
  if (!loja) notFound();
  const cfg = loja.config;

  const presentes = cartao.cadastro_completo ? await presentesPendentes(cartao.id) : [];
  const aviso = await ultimoAviso(loja.id);
  const base = await urlBase();
  const bonusCarimbo = cfg.boasvindas.ativo && cfg.boasvindas.tipo === "carimbo" ? cfg.boasvindas.carimbos : 0;
  const reservado = cartao.cadastro_completo && cartao.bonus_pendente && cartao.visitas === 0 && bonusCarimbo > 0;
  const textoBonus =
    cfg.boasvindas.ativo && cfg.boasvindas.tipo === "carimbo"
      ? `ganhe ${bonusCarimbo} carimbo${bonusCarimbo > 1 ? "s" : ""} extra${bonusCarimbo > 1 ? "s" : ""} na 1ª compra`
      : cfg.boasvindas.ativo
        ? `ganhe ${cfg.boasvindas.presente.toLowerCase()} na 1ª compra`
        : "comece a juntar carimbos";
  const regras = `${loja.carimbos_para_premio} carimbos = ${loja.premio}. Prêmio vale ${loja.validade_premio_dias} dias.${
    loja.compra_minima_centavos > 0 ? ` Compra mínima de ${(loja.compra_minima_centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.` : ""
  }`;

  return (
    <main className="pagina">
      {novo && !cartao.cadastro_completo && <p className="aviso aviso-ok">Seu cartão está pronto. Falta só o cadastro rapidinho.</p>}
      {ok && <p className="aviso aviso-ok">Cadastro concluído! {reservado ? "Seu carimbo de boas-vindas entra junto com a 1ª compra." : ""}</p>}
      {reaberto && <p className="aviso aviso-ok">Você já tinha um cartão aqui. Abrimos ele pra você.</p>}

      <CartaoVisual
        loja={loja}
        codigo={cartao.codigo}
        nome={cartao.nome}
        carimbos={cartao.carimbos}
        extra={reservado ? `+${bonusCarimbo} reservado` : undefined}
      />
      <p className="suave pequeno centro">Mostre este QR no caixa a cada compra.</p>

      {!cartao.cadastro_completo && (
        <Link href={`/c/${cartao.codigo}/cadastro`} className="faixa-cadastro" style={{ textDecoration: "none" }}>
          <span className="cresce" style={{ flex: 1 }}>
            Conclua seu cadastro e {textoBonus}
            <span className="pequeno" style={{ display: "block", fontWeight: 400 }}>
              Sem cadastro o cartão não junta carimbos.
            </span>
          </span>
          <span className="btn btn-primario">Concluir →</span>
        </Link>
      )}

      {presentes.length > 0 && (
        <section className="pilha-p">
          <h2>Pra retirar</h2>
          {presentes.map((p) => (
            <div key={p.id} className="presente-item">
              <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7a3 3 0 1 1 3-3c0 2-3 3-3 3s-3-1-3-3a3 3 0 1 1 3 3" />
              </svg>
              <div className="cresce">
                <strong>{p.descricao}</strong>
                <div className="pequeno suave">Vale até {dataCurta(p.valido_ate)} · mostre o QR no caixa</div>
              </div>
            </div>
          ))}
        </section>
      )}

      {aviso && (
        <div className="notificacao">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo" src={loja.logo_tipo ? `/api/logo/${loja.slug}` : "/logo-padrao.png"} alt="" />
          <div>
            <strong>{aviso.titulo}</strong>
            <p className="pequeno suave">{aviso.texto}</p>
          </div>
        </div>
      )}

      {walletAtiva() && (
        <a className="btn btn-grande btn-bloco" style={{ background: "#000", color: "#fff" }} href={`/api/wallet/google/${cartao.codigo}`}>
          Salvar na Google Wallet
        </a>
      )}

      {cartao.cadastro_completo && cfg.indicacao.ativo && (
        <section className="painel pilha">
          <div>
            <h3>Indique um amigo</h3>
            <p className="suave pequeno">
              {cfg.indicacao.tipo === "carimbo"
                ? `Ganhe ${cfg.indicacao.carimbos} carimbo${cfg.indicacao.carimbos > 1 ? "s" : ""} quando ele fizer a 1ª compra.`
                : `A cada ${cfg.indicacao.aCada} amigos que fizerem a 1ª compra, você ganha ${cfg.indicacao.premio}.`}
            </p>
          </div>
          <Compartilhar url={`${base}/l/${loja.slug}?ref=${cartao.codigo}`} titulo={`Entra no ${loja.nome_programa} da ${loja.nome}`} />
        </section>
      )}

      {cartao.cadastro_completo && (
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
              Os carimbos continuam os mesmos nos dois celulares. Se perder o link, encoste no NFC do balcão no celular novo e faça o cadastro com o mesmo
              número: o seu cartão abre de novo.
            </p>
          </div>
        </details>
      )}

      <section className="painel pilha-p">
        <p className="pequeno">
          <strong>Regras:</strong> {regras}
        </p>
        {loja.endereco && <p className="pequeno suave">{loja.endereco}</p>}
        <p className="pequeno suave">
          <strong>No iPhone:</strong> toque em Compartilhar e depois em &quot;Adicionar à Tela de Início&quot; pra ter o cartão sempre à mão.
        </p>
        <p className="pequeno">
          <Link href={`/privacidade?loja=${loja.slug}`}>Privacidade</Link>
        </p>
      </section>
    </main>
  );
}
