import Link from "next/link";
import QRCode from "qrcode";
import { carimbosPorDia, Loja, resumoLoja, ultimasLiberacoes } from "@/lib/db";
import { quando, reais } from "@/lib/util";

export default async function AbaInicio({ loja, base }: { loja: Loja; base: string }) {
  const [r, dias, ultimas] = await Promise.all([resumoLoja(loja.id), carimbosPorDia(loja.id), ultimasLiberacoes(loja.id)]);
  const maior = Math.max(1, ...dias.map((d) => d.n));
  const taxa = r.clientes ? Math.round((r.voltaram / r.clientes) * 100) : 0;
  const linkCadastro = `${base}/l/${loja.slug}`;
  const qr = await QRCode.toString(linkCadastro, { type: "svg", margin: 1 });

  return (
    <>
      {r.presentes > 0 && (
        <Link href={`/portal/${loja.slug}?aba=clientes&filtro=presente`} className="destaque-voucher" style={{ textDecoration: "none" }}>
          <span className="num">{r.presentes}</span>
          <span style={{ flex: 1 }}>
            <strong>Vouchers para retirar</strong>
            <span className="pequeno" style={{ display: "block" }}>
              {r.clientes_presente} cliente{r.clientes_presente > 1 ? "s" : ""} com prêmio liberado
            </span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      <div className="kpis">
        <div className="painel kpi">
          <div className="suave pequeno">Clientes no programa</div>
          <div className="valor">{r.clientes}</div>
          <div className="variacao">+{r.novos_mes} nos últimos 30 dias</div>
        </div>
        <div className="painel kpi">
          <div className="suave pequeno">Vendas com cartão (30 dias)</div>
          <div className="valor">{reais(r.vendas)}</div>
          <div className="variacao" style={{ color: "var(--suave)" }}>
            Ticket médio {reais(r.ticket)}
          </div>
        </div>
        <div className="painel kpi">
          <div className="suave pequeno">Voltaram 2+ vezes</div>
          <div className="valor">{taxa}%</div>
          <div className="variacao" style={{ color: "var(--suave)" }}>
            {r.voltaram} de {r.clientes} clientes
          </div>
        </div>
      </div>

      {r.alertas_semana > 0 && (
        <Link href={`/portal/${loja.slug}?aba=cartao&secao=fraude`} className="aviso" style={{ background: "var(--atencao-clara)", color: "var(--atencao)" }}>
          {r.alertas_semana} alerta{r.alertas_semana > 1 ? "s" : ""} de fraude esta semana. Ver →
        </Link>
      )}

      <div className="duas-col">
        <section className="painel">
          <div className="painel-cabeca">
            <div>
              <h2>Carimbos por dia</h2>
              <p className="suave pequeno">Últimos 14 dias</p>
            </div>
          </div>
          <div className="grafico" role="img" aria-label="Carimbos por dia nos últimos 14 dias">
            {dias.map((d) => (
              <div className="col" key={d.dia} title={`${d.dia}: ${d.n} carimbos`}>
                <div className="barra" style={{ height: `${Math.round((d.n / maior) * 100)}%` }} />
                <span className="dia">{d.dia.slice(0, 2)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="painel">
          <div className="painel-cabeca">
            <div>
              <h2>Últimas liberações</h2>
            </div>
          </div>
          {ultimas.length === 0 ? (
            <p className="vazio">Nenhum carimbo ainda.</p>
          ) : (
            <div className="lista">
              {ultimas.map((l, i) => (
                <div className="linha" key={i}>
                  <div className="avatar">{(l.nome || "?").slice(0, 1).toUpperCase()}</div>
                  <div className="cresce">
                    <strong>{l.nome || "Cliente"}</strong>
                    <div className="pequeno suave">
                      {l.tipo === "carimbo" ? `+${l.quantidade} carimbo${l.quantidade > 1 ? "s" : ""}` : l.tipo === "presente" ? `Entregue: ${l.detalhe}` : l.detalhe}
                      {l.atendente ? ` · por ${l.atendente}` : ""} · {quando(l.criado_em)}
                    </div>
                  </div>
                  <span className="pequeno">{l.valor_centavos ? reais(l.valor_centavos) : "—"}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="painel">
        <div className="painel-cabeca">
          <div>
            <h2>Balcão</h2>
            <p className="suave pequeno">Imprima o QR e grave o mesmo link na etiqueta NFC (app NFC Tools → Escrever → URL).</p>
          </div>
        </div>
        <div className="linha" style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
          <div className="qr-caixa" style={{ margin: 0 }} dangerouslySetInnerHTML={{ __html: qr }} />
          <div className="pilha-p cresce">
            <span className="suave pequeno">Link de cadastro</span>
            <a className="url" href={linkCadastro} target="_blank" rel="noreferrer">
              {linkCadastro}
            </a>
            <span className="suave pequeno" style={{ marginTop: 8 }}>
              App do caixa (abra no celular da loja e salve na tela de início)
            </span>
            <a className="url" href={`${base}/caixa/${loja.slug}`} target="_blank" rel="noreferrer">
              {base}/caixa/{loja.slug}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
