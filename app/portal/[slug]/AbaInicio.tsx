import Link from "next/link";
import QRCode from "qrcode";
import { carimbosPorDia, listarAlertas, listarClientes, Loja, resumoLoja, ultimasLiberacoes } from "@/lib/db";
import { quando, reais } from "@/lib/util";
import Estacoes from "../../Estacoes";
import Icone from "../../Icone";

export default async function AbaInicio({ loja, base }: { loja: Loja; base: string }) {
  const meta = loja.carimbos_para_premio;
  const [r, dias, ultimas, quase, alertas] = await Promise.all([
    resumoLoja(loja.id),
    carimbosPorDia(loja.id),
    ultimasLiberacoes(loja.id, 6),
    listarClientes(loja.id, "quase", "", meta),
    listarAlertas(loja.id, 1),
  ]);
  const maior = Math.max(1, ...dias.map((d) => d.n));
  const taxa = r.clientes ? Math.round((r.voltaram / r.clientes) * 100) : 0;
  const linkCadastro = `${base}/l/${loja.slug}`;
  const qr = await QRCode.toString(linkCadastro, { type: "svg", margin: 1, color: { dark: "#0d1b33", light: "#ffffff" } });
  const p = `/portal/${loja.slug}`;
  const maisPerto = [...quase].sort((a, b) => b.carimbos - a.carimbos).slice(0, 4);

  return (
    <>
      {r.presentes > 0 && (
        <Link href={`${p}?aba=clientes&filtro=presente`} className="placa">
          <span className="num">{r.clientes_presente}</span>
          <span className="cresce">
            <strong>
              {r.clientes_presente === 1 ? "1 cliente chegou ao fim da linha" : `${r.clientes_presente} clientes chegaram ao fim da linha`}
            </strong>
            <span className="pequeno">
              {r.presentes} {r.presentes === 1 ? "prêmio esperando" : "prêmios esperando"} retirada no balcão
            </span>
          </span>
          <span className="linha forte" style={{ gap: 6 }}>
            <span className="esconde-movel">Ver prêmios</span>
            <span className="seta">
              <Icone nome="seta" />
            </span>
          </span>
        </Link>
      )}

      <section className="resumo" aria-label="Resumo dos últimos 30 dias">
        <div>
          <span className="rot">Clientes no programa</span>
          <span className="valor">{r.clientes}</span>
          <span className={r.novos_mes > 0 ? "obs obs-ok" : "obs"}>+{r.novos_mes} nos últimos 30 dias</span>
        </div>
        <div>
          <span className="rot">Vendas com cartão</span>
          <span className="valor">{reais(r.vendas)}</span>
          <span className="obs">ticket médio {reais(r.ticket)}</span>
        </div>
        <div>
          <span className="rot">Voltaram 2+ vezes</span>
          <span className="valor">{taxa}%</span>
          <span className="obs">
            {r.voltaram} de {r.clientes} clientes
          </span>
        </div>
        {r.alertas_semana > 0 && alertas[0] && (
          <div className="alerta">
            <span className="linha forte pequeno" style={{ gap: 8 }}>
              <Icone nome="alerta" />
              {r.alertas_semana === 1 ? "1 alerta de fraude" : `${r.alertas_semana} alertas de fraude`}
            </span>
            <span className="pequeno">
              {alertas[0].titulo}, {quando(alertas[0].criado_em)}.
            </span>
            <Link href={`${p}?aba=cartao&secao=fraude`}>Revisar</Link>
          </div>
        )}
      </section>

      <div className="duas-col">
        <section className="painel pilha">
          <div className="entre" style={{ alignItems: "baseline" }}>
            <h2>Carimbos por dia</h2>
            <span className="pequeno suave">últimos 14 dias</span>
          </div>
          <div className="grafico" role="img" aria-label={`Carimbos por dia nos últimos 14 dias. Hoje: ${dias.at(-1)?.n ?? 0}`}>
            {dias.map((d, i) => {
              const hoje = i === dias.length - 1;
              return (
                <div className={`col${hoje ? " hoje" : ""}`} key={d.dia} title={`${d.dia}: ${d.n} carimbos`}>
                  {hoje && <span className="num">{d.n}</span>}
                  <div className="barra" style={{ height: `${Math.round((d.n / maior) * 85)}%` }} />
                  <span className="dia">{d.dia.slice(0, 2)}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="painel pilha" style={{ gap: 4 }}>
          <div className="entre" style={{ alignItems: "baseline" }}>
            <h2>Quase no prêmio</h2>
            <Link className="pequeno forte" href={`${p}?aba=clientes&filtro=quase`}>
              Todos
            </Link>
          </div>
          {maisPerto.length === 0 ? (
            <p className="vazio">Ninguém a 1 ou 2 carimbos do prêmio agora.</p>
          ) : (
            <ul className="lista quase">
              {maisPerto.map((c) => (
                <li key={c.id}>
                  <div>
                    <Link className="forte" style={{ color: "var(--tinta)" }} href={`${p}?aba=clientes&cliente=${c.codigo}`}>
                      {c.nome}
                    </Link>
                    <span className="pequeno suave">faltam {meta - c.carimbos}</span>
                  </div>
                  <Estacoes n={c.carimbos} total={meta} passo={14} largura={160} />
                </li>
              ))}
            </ul>
          )}
          <p className="pequeno suave" style={{ margin: "8px 0" }}>
            Um aviso agora pode trazer quem está a 1 ou 2 carimbos.
          </p>
          <Link className="btn btn-secundario" href={`${p}?aba=avisos&publico=quase`}>
            <Icone nome="avisos" />
            Avisar quem está quase lá
          </Link>
        </section>
      </div>

      <div className="duas-col">
        <section className="painel pilha" style={{ gap: 4 }}>
          <h2>Últimas liberações</h2>
          {ultimas.length === 0 ? (
            <p className="vazio">Nenhum carimbo ainda. Quando o caixa liberar o primeiro, ele aparece aqui.</p>
          ) : (
            <ul className="lista">
              {ultimas.map((l, i) => (
                <li className="linha" key={i}>
                  <div className="cresce">
                    <strong>{l.nome || "Cliente"}</strong>
                    <div className="pequeno suave">
                      {l.tipo === "carimbo" ? `+${l.quantidade} carimbo${l.quantidade > 1 ? "s" : ""}` : l.tipo === "presente" ? `Retirou ${l.detalhe}` : l.detalhe}
                      {l.atendente ? ` · ${l.atendente}` : ""} · {quando(l.criado_em)}
                    </div>
                  </div>
                  <span className="numeros">{l.valor_centavos ? reais(l.valor_centavos) : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="painel pilha">
          <div className="pilha-p">
            <h2>Balcão</h2>
            <p className="suave pequeno">Imprima o QR e grave o mesmo link na etiqueta NFC (app NFC Tools: Escrever, URL). Quem encosta cai direto no cadastro.</p>
          </div>
          <div className="linha" style={{ flexWrap: "wrap", alignItems: "flex-start", gap: 18 }}>
            <div className="qr-caixa" style={{ width: 150, border: "1px solid var(--linha)" }} dangerouslySetInnerHTML={{ __html: qr }} />
            <div className="pilha-p cresce" style={{ minWidth: 180 }}>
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
      </div>
    </>
  );
}
