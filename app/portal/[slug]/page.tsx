// Portal do lojista: sorveteriadoze.suamarca.com.br (ou /portal/<loja> sem subdomínio)
import Link from "next/link";
import { notFound } from "next/navigation";
import { buscarLoja, urlBase } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { entrarPortal, sairPortal } from "./acoes";
import AbaAvisos from "./AbaAvisos";
import AbaCartao from "./AbaCartao";
import AbaClientes from "./AbaClientes";
import AbaEquipe from "./AbaEquipe";
import AbaInicio from "./AbaInicio";
import Icone from "./Icone";
import { BotaoMenu, BotaoTema } from "./MenuPortal";
import type { Busca } from "./tipos";

export const dynamic = "force-dynamic";

const ABAS = [
  { id: "inicio", rotulo: "Início", sub: "Resumo dos últimos 30 dias" },
  { id: "clientes", rotulo: "Clientes", sub: "Quem tem voucher e quanto já gastou" },
  { id: "cartao", rotulo: "Cartão", sub: "Prêmio, automações, segurança e privacidade" },
  { id: "avisos", rotulo: "Avisos", sub: "Mensagens de proximidade e campanhas" },
  { id: "equipe", rotulo: "Equipe", sub: "Atendentes que liberam os carimbos" },
] as const;



export default async function Portal({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Busca> }) {
  const { slug } = await params;
  const busca = await searchParams;
  const loja = await buscarLoja(slug);
  if (!loja) notFound();
  const logo = loja.logo_tipo ? `/api/logo/${loja.slug}` : "/logo-padrao.png";

  if (!(await lerSessao("dono", slug))) {
    return (
      <main className="pagina" style={{ minHeight: "100dvh", justifyContent: "center" }}>
        <div className="linha">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-loja" src={logo} alt="" />
          <div>
            <strong>{loja.nome}</strong>
            <div className="suave pequeno">Portal do lojista</div>
          </div>
        </div>
        <form action={entrarPortal} className="painel pilha">
          <input type="hidden" name="slug" value={slug} />
          <label className="campo">
            PIN do dono
            <input className="entrada" name="pin" type="password" inputMode="numeric" autoComplete="current-password" required autoFocus />
          </label>
          {busca.erro === "pin" && <p className="aviso aviso-erro">PIN incorreto.</p>}
          <button className="btn btn-primario btn-bloco">Entrar</button>
        </form>
      </main>
    );
  }

  const aba = ABAS.find((a) => a.id === busca.aba) ?? ABAS[0];
  const base = await urlBase();

  return (
    <div className="portal">
      <nav className="lateral" aria-label="Menu do portal">
        <div className="marca">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo-loja" src={logo} alt="" />
          <div style={{ minWidth: 0 }}>
            <strong>{loja.nome}</strong>
            <div className="mini suave">Portal do lojista</div>
          </div>
        </div>
        {ABAS.map((a) => (
          <Link key={a.id} href={`/portal/${slug}?aba=${a.id}`} className="item-menu" aria-current={a.id === aba.id ? "page" : undefined}>
            <Icone nome={a.id} />
            {a.rotulo}
          </Link>
        ))}
        <div className="pe">
          <a className="item-menu" href={`/caixa/${slug}`} target="_blank" rel="noreferrer">
            <Icone nome="caixa" />
            App do caixa
          </a>
          <form action={sairPortal}>
            <input type="hidden" name="slug" value={slug} />
            <button className="item-menu" style={{ border: 0, background: "none", font: "inherit", cursor: "pointer", width: "100%" }}>
              <Icone nome="sair" />
              Sair
            </button>
          </form>
        </div>
      </nav>

      <main className="conteudo">
        <div className="topo-portal">
          <BotaoMenu />
          <div>
            <p className="suave pequeno">{aba.sub}</p>
            <h1>{aba.rotulo}</h1>
          </div>
          <BotaoTema />
        </div>

        {aba.id === "inicio" && <AbaInicio loja={loja} base={base} />}
        {aba.id === "clientes" && <AbaClientes loja={loja} busca={busca} />}
        {aba.id === "cartao" && <AbaCartao loja={loja} busca={busca} />}
        {aba.id === "avisos" && <AbaAvisos loja={loja} busca={busca} />}
        {aba.id === "equipe" && <AbaEquipe loja={loja} busca={busca} base={base} />}
      </main>
    </div>
  );
}
