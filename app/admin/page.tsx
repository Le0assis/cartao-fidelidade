// Área do administrador: todas as lojas, bloqueio e mensalidades.
import Link from "next/link";
import { gerarMensalidadesDoMes, listarLojas, lojasComAtraso, mensalidadesDoMes, modoLocal, resumoMensalidades } from "@/lib/db";
import { adminBloqueado, podeUsarAdmin } from "@/lib/sessao";
import { reais } from "@/lib/util";
import Icone from "../Icone";
import { entrarAdmin, rodarRotina } from "./acoes";
import Topo, { SeloMensalidade, situacaoMensalidade } from "./Topo";

export const dynamic = "force-dynamic";

export default async function Admin({ searchParams }: { searchParams: Promise<{ erro?: string; aviso?: string }> }) {
  const { erro, aviso } = await searchParams;

  if (adminBloqueado() || !(await podeUsarAdmin())) {
    return (
      <div className="portal">
        <Topo />
        <main className="pagina" style={{ paddingTop: 48 }}>
          <h1>Área do administrador</h1>
          {adminBloqueado() ? (
            <p className="aviso aviso-erro">Configure a variável ADMIN_PIN para usar esta área fora do computador.</p>
          ) : (
            <form action={entrarAdmin} className="painel pilha">
              <label className="campo">
                PIN de administrador
                <input className="entrada" name="pin" type="password" inputMode="numeric" required autoFocus />
              </label>
              {erro && <p className="aviso aviso-erro">PIN incorreto.</p>}
              <button className="btn btn-primario btn-bloco">Entrar</button>
            </form>
          )}
        </main>
      </div>
    );
  }

  await gerarMensalidadesDoMes();
  const [lojas, doMes, resumo, atrasadas] = await Promise.all([listarLojas(), mensalidadesDoMes(), resumoMensalidades(), lojasComAtraso()]);
  const bloqueadas = lojas.filter((l) => l.bloqueada).length;
  const clientes = lojas.reduce((s, l) => s + l.clientes, 0);

  return (
    <div className="portal">
      <Topo atual="lojas" />
      <main className="conteudo">
        <div className="titulo-pagina">
          <div>
            <h1>Lojas</h1>
            <p>{modoLocal() ? "Banco local deste computador (pasta .dados-local)." : "Banco no Supabase."}</p>
          </div>
          <Link className="btn btn-primario" href="/admin/nova">
            <Icone nome="mais" />
            Nova loja
          </Link>
        </div>
        {aviso && <p className="aviso aviso-ok">{aviso}</p>}

        <section className="resumo" aria-label="Resumo">
          <div>
            <span className="rot">Lojas cadastradas</span>
            <span className="valor">{lojas.length}</span>
            <span className="obs">
              {lojas.length - bloqueadas} ativa{lojas.length - bloqueadas === 1 ? "" : "s"}
              {bloqueadas ? ` · ${bloqueadas} bloqueada${bloqueadas > 1 ? "s" : ""}` : ""} · {clientes} clientes
            </span>
          </div>
          <div>
            <span className="rot">Mensalidades do mês</span>
            <span className="valor">{reais(resumo.previsto)}</span>
            <span className="obs">soma das cobranças deste mês</span>
          </div>
          <div>
            <span className="rot">Recebido no mês</span>
            <span className="valor">{reais(resumo.recebido)}</span>
            <span className={resumo.recebido > 0 ? "obs obs-ok" : "obs"}>
              {resumo.previsto ? `${Math.round((resumo.recebido / resumo.previsto) * 100)}% do previsto` : "nenhuma cobrança ainda"}
            </span>
          </div>
          <div className={resumo.atrasado > 0 ? "alerta" : undefined}>
            <span className="rot" style={resumo.atrasado > 0 ? { color: "inherit" } : undefined}>
              Em atraso
            </span>
            <span className="valor">{reais(resumo.atrasado)}</span>
            <span className="obs" style={resumo.atrasado > 0 ? { color: "inherit" } : undefined}>
              {resumo.lojas_atrasadas === 0 ? "ninguém atrasado" : `${resumo.lojas_atrasadas} loja${resumo.lojas_atrasadas > 1 ? "s" : ""}`}
            </span>
          </div>
        </section>

        {lojas.length === 0 ? (
          <section className="painel vazio">
            Nenhuma loja ainda. <Link href="/admin/nova">Crie a primeira</Link>.
          </section>
        ) : (
          <div className="tabela-envolve">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Loja</th>
                  <th scope="col" className="dir">
                    Clientes
                  </th>
                  <th scope="col" className="dir">
                    Carimbos (30 dias)
                  </th>
                  <th scope="col" className="dir">
                    Mensalidade
                  </th>
                  <th scope="col">Este mês</th>
                  <th scope="col">Situação</th>
                </tr>
              </thead>
              <tbody>
                {lojas.map((l) => {
                  const m = doMes.find((x) => x.loja_id === l.id);
                  return (
                    <tr key={l.id}>
                      <td>
                        <div className="linha">
                          <span className="avatar" style={{ background: l.cor_fundo }} aria-hidden="true" />
                          <div>
                            <Link className="nome" href={`/admin/${l.slug}`}>
                              {l.nome}
                            </Link>
                            <span className="sub">{l.responsavel || l.slug}</span>
                          </div>
                        </div>
                      </td>
                      <td className="dir">{l.clientes}</td>
                      <td className="dir">{l.carimbos_mes}</td>
                      <td className="dir">
                        {l.mensalidade_centavos ? (
                          <>
                            <strong>{reais(l.mensalidade_centavos)}</strong>
                            <span className="sub">vence dia {l.dia_vencimento}</span>
                          </>
                        ) : (
                          <span className="suave">—</span>
                        )}
                      </td>
                      <td>
                        <span className="linha" style={{ gap: 6, flexWrap: "wrap" }}>
                          <SeloMensalidade situacao={situacaoMensalidade(m)} />
                          {atrasadas.includes(l.id) && situacaoMensalidade(m) !== "atrasado" && <span className="selo selo-perigo">Mês anterior atrasado</span>}
                        </span>
                      </td>
                      <td>{l.bloqueada ? <span className="selo selo-perigo">Bloqueada</span> : <span className="selo selo-ok">Ativa</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <form action={rodarRotina} className="nota-tracejada">
          <input type="hidden" name="volta" value="/admin" />
          <span className="cresce">
            <strong>Rotina diária.</strong> <span className="suave">No ar, roda sozinha todo dia às 10h: presente de aniversário e aviso pra quem sumiu.</span>
          </span>
          <button className="btn btn-secundario">Rodar agora</button>
        </form>
      </main>
    </div>
  );
}
