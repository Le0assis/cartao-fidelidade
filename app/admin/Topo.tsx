import Link from "next/link";
import BotaoTema from "../BotaoTema";

// Barra do topo da área do administrador
export default function Topo({ atual }: { atual?: string }) {
  return (
    <header className="topo">
      <div className="topo-dentro">
        <Link className="topo-marca" href="/admin">
          <span className="marca-quadrada">CF</span>
          <span>Cartão Fidelidade</span>
        </Link>
        <nav className="topo-nav" aria-label="Menu do admin">
          <Link href="/admin" aria-current={atual === "lojas" ? "page" : undefined}>
            Lojas
          </Link>
          <Link href="/admin/nova" aria-current={atual === "nova" ? "page" : undefined}>
            Nova loja
          </Link>
        </nav>
        <div className="topo-acoes">
          <BotaoTema />
        </div>
      </div>
    </header>
  );
}

export function situacaoMensalidade(m: { pago_em: Date | null; vencimento: Date | string } | undefined) {
  if (!m) return null;
  if (m.pago_em) return "pago" as const;
  const venc = new Date(m.vencimento).toISOString().slice(0, 10);
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return venc < hoje ? ("atrasado" as const) : ("pendente" as const);
}

export function SeloMensalidade({ situacao }: { situacao: ReturnType<typeof situacaoMensalidade> }) {
  if (situacao === "pago") return <span className="selo selo-ok">Pago</span>;
  if (situacao === "atrasado") return <span className="selo selo-perigo">Atrasado</span>;
  if (situacao === "pendente") return <span className="selo selo-atencao">Em aberto</span>;
  return <span className="selo selo-neutro">Sem cobrança</span>;
}

// Datas sem hora (date do Postgres) chegam como meia-noite UTC
export const mesDe = (d: Date | string) =>
  new Date(d).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).replace(/^./, (c) => c.toUpperCase());
export const diaDe = (d: Date | string) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
