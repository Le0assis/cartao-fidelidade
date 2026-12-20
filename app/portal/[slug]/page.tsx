// Portal do lojista: sorveteriadoze.suamarca.com.br (ou /portal/<loja> sem subdomínio)
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarLoja, urlBase } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { agoraSaoPaulo } from "@/lib/config";
import BotaoTema from "../../BotaoTema";
import Icone from "../../Icone";
import { entrarPortal, sairPortal } from "./acoes";
import AbaAvisos from "./AbaAvisos";
import AbaCartao from "./AbaCartao";
import AbaClientes from "./AbaClientes";
import AbaEquipe from "./AbaEquipe";
import AbaInicio from "./AbaInicio";
import type { Busca } from "./tipos";

export const dynamic = "force-dynamic";

const ABAS = [
  { id: "inicio", rotulo: "Início", sub: "Resumo dos últimos 30 dias" },
  { id: "clientes", rotulo: "Clientes", sub: "Cada cliente é uma linha: a última estação é o prêmio" },
  { id: "cartao", rotulo: "Cartão", sub: "Prêmio, promoções automáticas, segurança e privacidade" },
  { id: "avisos", rotulo: "Avisos", sub: "Mensagens que chegam no cartão do cliente" },
  { id: "equipe", rotulo: "Equipe", sub: "Quem pode dar carimbo e entregar prêmio" },
] as const;

function saudacao() {
  const h = Number(agoraSaoPaulo().hora.slice(0, 2));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

function Marca({ nome, logo }: { nome: string; logo: string | null }) {
  return (
    <span className="marca-quadrada">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logo ? <img src={logo} alt="" /> : nome.slice(0, 1).toUpperCase()}
    </span>
  );
}

export default async function Portal({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Busca> }) {
  const { slug } = await params;
  const busca = await searchParams;
  const loja = await buscarLoja(slug);
  if (!loja) notFound();
  const logo = loja.logo_tipo ? `/api/logo/${loja.slug}` : null;

  if (!(await lerSessao("dono", slug))) {
    return (
      <div className="portal">
        <header className="topo">
          <div className="topo-dentro">
            <span className="topo-marca">
              <Marca nome={loja.nome} logo={logo} />
              <span>{loja.nome}</span>
            </span>
            <div className="topo-acoes">
              <BotaoTema />
            </div>
          </div>
        </header>
        <main className="pagina" style={{ paddingTop: 48 }}>
          <div className="pilha-p">
            <h1>Portal do lojista</h1>
            <p className="suave">Entre com o PIN do dono da loja.</p>
          </div>
          <form action={entrarPortal} className="painel pilha">
            <input type="hidden" name="slug" value={slug} />
            <label className="campo">
              PIN do dono
              <input className="entrada" name="pin" type="password" inputMode="numeric" autoComplete="current-password" required autoFocus />
            </label>
            {busca.erro === "pin" && <p className="aviso aviso-erro">PIN incorreto. Confira e tente de novo.</p>}
            <button className="btn btn-primario btn-bloco">Entrar</button>
          </form>
        </main>
      </div>
    );
  }

  const aba = ABAS.find((a) => a.id === busca.aba) ?? ABAS[0];
  const base = await urlBase();
  const acao =
    aba.id === "clientes" ? (
      <Link className="btn btn-primario" href={`/portal/${slug}?aba=clientes&cadastrar=1`}>
        <Icone nome="mais" />
        Cadastrar no balcão
      </Link>
    ) : null;

  return (
    <div className="portal">
      <header className="topo">
        <div className="topo-dentro">
          <Link className="topo-marca" href={`/portal/${slug}`}>
            <Marca nome={loja.nome} logo={logo} />
            <span>{loja.nome}</span>
          </Link>
          <nav className="topo-nav" aria-label="Menu do portal">
            {ABAS.map((a) => (
              <Link key={a.id} href={`/portal/${slug}?aba=${a.id}`} aria-current={a.id === aba.id ? "page" : undefined}>
                {a.rotulo}
              </Link>
            ))}
          </nav>
          <div className="topo-acoes">
            <BotaoTema />
            <a className="btn-topo" href={`/caixa/${slug}`} target="_blank" rel="noreferrer">
              <Icone nome="caixa" />
              <span className="rotulo-largo">App do caixa</span>
            </a>
            <form action={sairPortal}>
              <input type="hidden" name="slug" value={slug} />
              <button className="btn-topo btn-topo-texto" aria-label="Sair">
                <Icone nome="sair" />
                <span className="rotulo-largo">Sair</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      {loja.bloqueada && (
        <div className="faixa-bloqueio" role="alert">
          <div>
            <Icone nome="cadeado" />
            <span>
              Loja bloqueada{loja.motivo_bloqueio ? `: ${loja.motivo_bloqueio}` : ""}. O cadastro dos clientes e o app do caixa estão parados. Fale com o suporte do
              cartão fidelidade.
            </span>
          </div>
        </div>
      )}

      <main className="conteudo">
        <div className="titulo-pagina">
          <div>
            <h1>{aba.id === "inicio" ? saudacao() : aba.rotulo}</h1>
            <p>{aba.sub}</p>
          </div>
          {acao}
        </div>

        {aba.id === "inicio" && <AbaInicio loja={loja} base={base} />}
        {aba.id === "clientes" && <AbaClientes loja={loja} busca={busca} base={base} />}
        {aba.id === "cartao" && <AbaCartao loja={loja} busca={busca} />}
        {aba.id === "avisos" && <AbaAvisos loja={loja} busca={busca} />}
        {aba.id === "equipe" && <AbaEquipe loja={loja} busca={busca} base={base} />}
      </main>
    </div>
  );
}
