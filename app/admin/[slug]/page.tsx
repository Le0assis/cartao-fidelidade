// Gerência de uma loja: dados, mensalidade, bloqueio e ferramentas de teste.
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buscarLoja, gerarMensalidadesDoMes, listarClientes, listarMensalidades, presentesPendentes, resumoLoja, urlBase } from "@/lib/db";
import { podeUsarAdmin } from "@/lib/sessao";
import { dataCurta, mostrarCodigo, reais, telefoneBonito } from "@/lib/util";
import Compartilhar from "../../Compartilhar";
import Icone from "../../Icone";
import LinkComQr from "../../LinkComQr";
import {
  alternarBloqueio,
  carimboTeste,
  editarLoja,
  lancarMensalidade,
  novoCliente,
  pagarMensalidade,
  presenteTeste,
  removerCliente,
  removerLoja,
  removerMensalidade,
  salvarPlano,
} from "../acoes";
import Topo, { diaDe, mesDe, SeloMensalidade, situacaoMensalidade } from "../Topo";

export const dynamic = "force-dynamic";

const ABAS = [
  ["dados", "Dados"],
  ["mensalidade", "Mensalidade"],
  ["testes", "Links e testes"],
] as const;

const OKS: Record<string, string> = {
  "1": "Dados salvos.",
  bloqueada: "Loja bloqueada. Clientes e caixa param até você desbloquear.",
  desbloqueada: "Loja desbloqueada. Tudo volta a funcionar.",
  plano: "Mensalidade salva.",
  lancada: "Cobrança lançada.",
  paga: "Pagamento registrado.",
  desfeita: "Pagamento desfeito.",
};

export default async function AdminLoja({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ aba?: string; novo?: string; aviso?: string; erro?: string; ok?: string }>;
}) {
  if (!(await podeUsarAdmin())) redirect("/admin");
  const { slug } = await params;
  const { aba: abaPedida, novo, aviso, erro, ok } = await searchParams;
  const loja = await buscarLoja(slug);
  if (!loja) notFound();
  const aba = ABAS.find(([a]) => a === abaPedida)?.[0] ?? "dados";
  const base = await urlBase();
  const idLoja = <input type="hidden" name="loja_id" value={loja.id} />;

  await gerarMensalidadesDoMes();
  const [resumo, mensalidades] = await Promise.all([resumoLoja(loja.id), listarMensalidades(loja.id)]);
  const atrasadas = mensalidades.filter((m) => situacaoMensalidade(m) === "atrasado");
  const mesAtual = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7);

  return (
    <div className="portal">
      <Topo />
      <main className="conteudo">
        <p className="pequeno">
          <Link href="/admin">← Todas as lojas</Link>
        </p>
        <div className="titulo-pagina">
          <div>
            <div className="linha" style={{ gap: 14 }}>
              <span className="avatar" style={{ background: loja.cor_fundo, width: 44, height: 44 }} aria-hidden="true" />
              <h1>{loja.nome}</h1>
              {loja.bloqueada ? <span className="selo selo-perigo">Bloqueada</span> : <span className="selo selo-ok">Ativa</span>}
            </div>
            <p>
              {resumo.clientes} clientes · {loja.carimbos_para_premio} carimbos = {loja.premio} · desde {dataCurta(loja.criado_em)}
              {loja.responsavel ? ` · ${loja.responsavel}` : ""}
              {loja.telefone_responsavel ? ` · ${telefoneBonito(loja.telefone_responsavel)}` : ""}
            </p>
          </div>
          <div className="linha-acoes">
            <a className="btn btn-secundario" href={`/portal/${loja.slug}`} target="_blank" rel="noreferrer">
              Abrir portal
            </a>
          </div>
        </div>

        {ok && OKS[ok] && <p className="aviso aviso-ok">{OKS[ok]}</p>}

        <section className={`painel ${loja.bloqueada ? "" : ""}`} style={loja.bloqueada ? { borderColor: "var(--perigo)" } : undefined}>
          <form action={alternarBloqueio} className="linha" style={{ flexWrap: "wrap", gap: 14 }}>
            {idLoja}
            <input type="hidden" name="aba" value={aba} />
            <span style={{ color: loja.bloqueada ? "var(--perigo)" : "var(--suave)" }}>
              <Icone nome="cadeado" />
            </span>
            <div className="cresce pilha-p" style={{ gap: 2, minWidth: 220 }}>
              <strong>{loja.bloqueada ? "Loja bloqueada" : "Bloquear loja"}</strong>
              <span className="pequeno suave">
                {loja.bloqueada
                  ? `Motivo: ${loja.motivo_bloqueio || "não informado"}. Desde ${dataCurta(loja.bloqueada_em)}. Cadastro, cartão dos clientes e caixa estão parados; o dono ainda entra no portal e vê o aviso.`
                  : "Para o cadastro, o cartão dos clientes e o app do caixa. Os dados continuam guardados e voltam ao desbloquear."}
              </span>
            </div>
            {loja.bloqueada ? (
              <button className="btn btn-primario">Desbloquear</button>
            ) : (
              <>
                <input className="entrada" name="motivo" placeholder="Motivo (ex: mensalidade em atraso)" style={{ width: 280 }} defaultValue={atrasadas.length ? "Mensalidade em atraso" : ""} aria-label="Motivo do bloqueio" />
                <button className="btn btn-perigo">Bloquear</button>
              </>
            )}
          </form>
        </section>

        <nav className="admin-abas" aria-label="Seções da loja">
          {ABAS.map(([a, rotulo]) => (
            <Link key={a} href={`/admin/${loja.slug}?aba=${a}`} aria-current={a === aba ? "page" : undefined}>
              {rotulo}
              {a === "mensalidade" && atrasadas.length > 0 && (
                <span className="selo selo-perigo" style={{ marginLeft: 8 }}>
                  {atrasadas.length}
                </span>
              )}
            </Link>
          ))}
        </nav>

        {aba === "dados" && (
          <form action={editarLoja} className="painel pilha" style={{ maxWidth: 900 }}>
            {idLoja}
            <div className="grade-campos">
              <label className="campo">
                Nome da loja
                <input className="entrada" name="nome" defaultValue={loja.nome} required maxLength={50} />
              </label>
              <label className="campo">
                Endereço do portal
                <input className="entrada" value={`/portal/${loja.slug}`} readOnly aria-readonly="true" />
                <span className="ajuda">Não muda, pra não quebrar o NFC e os QR já impressos.</span>
              </label>
            </div>
            <div className="grade-campos">
              <label className="campo">
                Responsável
                <input className="entrada" name="responsavel" defaultValue={loja.responsavel ?? ""} maxLength={60} />
              </label>
              <label className="campo">
                Celular do responsável
                <input className="entrada" name="telefone_responsavel" type="tel" defaultValue={telefoneBonito(loja.telefone_responsavel)} />
              </label>
              <label className="campo">
                E-mail (também é o contato de privacidade)
                <input className="entrada" name="email" type="email" defaultValue={loja.email_contato ?? ""} />
              </label>
            </div>
            <div className="grade-campos">
              <label className="campo">
                Prêmio
                <input className="entrada" name="premio" defaultValue={loja.premio} maxLength={60} />
              </label>
              <label className="campo">
                Carimbos pro prêmio
                <input className="entrada" name="meta" type="number" min={2} max={20} defaultValue={loja.carimbos_para_premio} />
              </label>
              <label className="campo">
                Cor do cartão
                <input className="entrada" name="cor" type="color" defaultValue={loja.cor_fundo} />
              </label>
            </div>
            <label className="campo" style={{ maxWidth: 320 }}>
              <span>
                Novo PIN do dono <span className="opcional">(só se ele esqueceu)</span>
              </span>
              <input className="entrada" name="pin_dono" inputMode="numeric" maxLength={8} placeholder="4 a 8 números" />
            </label>
            {erro === "pin" && <p className="aviso aviso-erro">O PIN do dono precisa ter de 4 a 8 números.</p>}
            <div className="rodape-form">
              <button className="btn btn-primario">Salvar mudanças</button>
              <span className="pequeno suave">As regras de promoção, avisos e equipe o dono muda no portal.</span>
            </div>
          </form>
        )}

        {aba === "mensalidade" && (
          <div className="col-lateral">
            <section className="pilha">
              {mensalidades.length === 0 ? (
                <section className="painel vazio">Nenhuma cobrança ainda. Defina o valor da mensalidade ao lado: a do mês entra sozinha.</section>
              ) : (
                <div className="tabela-envolve">
                  <table className="tabela">
                    <thead>
                      <tr>
                        <th scope="col">Mês</th>
                        <th scope="col" className="dir">
                          Valor
                        </th>
                        <th scope="col">Vencimento</th>
                        <th scope="col">Situação</th>
                        <th scope="col" className="dir">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {mensalidades.map((m) => {
                        const sit = situacaoMensalidade(m);
                        return (
                          <tr key={m.id}>
                            <td>
                              <strong style={{ fontWeight: 600 }}>{mesDe(m.competencia)}</strong>
                              {m.pago_em && (
                                <span className="sub">
                                  pago em {dataCurta(m.pago_em)}
                                  {m.forma ? ` · ${m.forma}` : ""}
                                </span>
                              )}
                            </td>
                            <td className="dir">{reais(m.valor_centavos)}</td>
                            <td>{diaDe(m.vencimento)}</td>
                            <td>
                              <SeloMensalidade situacao={sit} />
                            </td>
                            <td className="dir">
                              {m.pago_em ? (
                                <form action={pagarMensalidade}>
                                  {idLoja}
                                  <input type="hidden" name="id" value={m.id} />
                                  <input type="hidden" name="paga" value="0" />
                                  <button className="btn btn-texto">Desfazer</button>
                                </form>
                              ) : (
                                <div className="linha" style={{ justifyContent: "flex-end", gap: 6 }}>
                                  <form action={pagarMensalidade} className="linha" style={{ gap: 6 }}>
                                    {idLoja}
                                    <input type="hidden" name="id" value={m.id} />
                                    <input type="hidden" name="paga" value="1" />
                                    <select className="entrada" name="forma" style={{ width: 130, minHeight: 40 }} aria-label="Forma de pagamento" defaultValue="Pix">
                                      <option>Pix</option>
                                      <option>Transferência</option>
                                      <option>Boleto</option>
                                      <option>Dinheiro</option>
                                      <option>Cartão</option>
                                    </select>
                                    <button className="btn btn-primario" style={{ minHeight: 40 }}>
                                      Marcar pago
                                    </button>
                                  </form>
                                  <form action={removerMensalidade}>
                                    {idLoja}
                                    <input type="hidden" name="id" value={m.id} />
                                    <button className="btn-icone" aria-label={`Apagar cobrança de ${mesDe(m.competencia)}`} title="Apagar cobrança">
                                      <Icone nome="fechar" />
                                    </button>
                                  </form>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="nota">
                Hoje o pagamento é marcado à mão. A tabela de cobranças já tem lugar pro id da cobrança e o link de pagamento de um gateway (Asaas, Mercado Pago),
                pra quando for integrar.
              </p>
            </section>

            <div className="pilha" style={{ gap: 24 }}>
              <form action={salvarPlano} className="painel pilha">
                {idLoja}
                <h2>Plano</h2>
                <label className="campo">
                  Mensalidade
                  <input
                    className="entrada"
                    name="valor"
                    inputMode="decimal"
                    placeholder="R$ 0,00"
                    defaultValue={loja.mensalidade_centavos ? (loja.mensalidade_centavos / 100).toFixed(2).replace(".", ",") : ""}
                  />
                  <span className="ajuda">Vazio ou zero: loja sem cobrança.</span>
                </label>
                <label className="campo">
                  Dia do vencimento
                  <input className="entrada" name="dia" type="number" min={1} max={28} defaultValue={loja.dia_vencimento} />
                </label>
                <button className="btn btn-primario btn-bloco">Salvar plano</button>
              </form>

              <form action={lancarMensalidade} className="painel pilha">
                {idLoja}
                <div className="pilha-p" style={{ gap: 4 }}>
                  <h2>Lançar outro mês</h2>
                  <p className="pequeno suave">Pra registrar um mês anterior ou corrigir um valor.</p>
                </div>
                <label className="campo">
                  Mês
                  <input className="entrada" name="mes" type="month" defaultValue={mesAtual} required />
                </label>
                <label className="campo">
                  Valor
                  <input
                    className="entrada"
                    name="valor"
                    inputMode="decimal"
                    required
                    defaultValue={loja.mensalidade_centavos ? (loja.mensalidade_centavos / 100).toFixed(2).replace(".", ",") : ""}
                  />
                </label>
                {erro === "lancar" && <p className="aviso aviso-erro">Informe o mês e um valor.</p>}
                <button className="btn btn-secundario btn-bloco">Lançar</button>
              </form>
            </div>
          </div>
        )}

        {aba === "testes" && <Testes loja={loja} base={base} novo={novo} aviso={aviso} erro={erro} />}
      </main>
    </div>
  );
}

async function Testes({
  loja,
  base,
  novo,
  aviso,
  erro,
}: {
  loja: NonNullable<Awaited<ReturnType<typeof buscarLoja>>>;
  base: string;
  novo?: string;
  aviso?: string;
  erro?: string;
}) {
  const clientes = await listarClientes(loja.id, "todos", "", loja.carimbos_para_premio);
  const presentes = Object.fromEntries(await Promise.all(clientes.map(async (c) => [c.id, c.presentes ? await presentesPendentes(c.id) : []] as const)));
  const idLoja = <input type="hidden" name="loja_id" value={loja.id} />;
  return (
    <div className="duas-col">
      <div className="pilha">
        {base.includes("localhost") && (
          <p className="aviso aviso-atencao">Você está em localhost: os links só abrem neste computador. Pra abrir em outro celular, use o túnel do README.</p>
        )}
        <LinkComQr titulo="Cadastro do cliente (NFC e QR do balcão)" descricao="quem não tem cartão cai no cadastro" url={`${base}/l/${loja.slug}`} />
        <LinkComQr titulo="App do caixa" descricao="atendente entra com PIN" url={`${base}/caixa/${loja.slug}`} />
        <LinkComQr titulo="Portal do lojista" descricao="PIN do dono" url={`${base}/portal/${loja.slug}`} />

        <h2 style={{ marginTop: 12 }}>Clientes ({clientes.length})</h2>
        {aviso && <p className="aviso aviso-erro">{aviso}</p>}
        {clientes.length === 0 && <p className="nota">Nenhum cliente ainda.</p>}
        {clientes.map((c) => {
          const url = `${base}/c/${c.codigo}`;
          return (
            <div key={c.id} id={`cliente-${c.codigo}`} className="painel pilha" style={novo === c.codigo ? { borderColor: "var(--trilho)" } : undefined}>
              <div className="entre">
                <strong>{c.nome}</strong>
                <span className="pequeno suave">
                  {mostrarCodigo(c.codigo)} · {c.carimbos}/{loja.carimbos_para_premio} · {c.visitas} visita(s)
                </span>
              </div>
              {novo === c.codigo && <p className="aviso aviso-ok">Cliente criado! Mande o link do cartão pro outro celular.</p>}
              <a href={url} className="url" target="_blank" rel="noreferrer">
                {url}
              </a>
              <Compartilhar url={url} titulo={`Seu cartão fidelidade ${loja.nome}`} />
              {presentes[c.id]?.map((p) => (
                <form key={p.id} action={presenteTeste} className="presente-item">
                  {idLoja}
                  <input type="hidden" name="presente_id" value={p.id} />
                  <span className="cresce">{p.descricao}</span>
                  <button className="btn btn-primario">Entregar</button>
                </form>
              ))}
              <div className="linha-acoes">
                <form action={carimboTeste}>
                  <input type="hidden" name="codigo" value={c.codigo} />
                  <button className="btn btn-secundario">+ carimbo</button>
                </form>
                <form action={removerCliente}>
                  <input type="hidden" name="codigo" value={c.codigo} />
                  <button className="btn btn-texto">Apagar</button>
                </form>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pilha" style={{ gap: 24 }}>
        <form action={novoCliente} className="painel pilha">
          {idLoja}
          <div className="pilha-p" style={{ gap: 4 }}>
            <h2>Criar cliente de teste</h2>
            <p className="suave pequeno">Pula o cadastro. Pra testar o fluxo real, abra o link de cadastro.</p>
          </div>
          <label className="campo">
            Nome
            <input className="entrada" name="nome" placeholder="Em branco = nome automático" />
          </label>
          <label className="campo">
            <span>
              Celular <span className="opcional">(opcional)</span>
            </span>
            <input className="entrada" name="telefone" type="tel" placeholder="Em branco = número de teste" />
          </label>
          {erro === "telefone" && <p className="aviso aviso-erro">Já existe cliente com esse celular nesta loja.</p>}
          <button className="btn btn-primario">Criar cliente</button>
        </form>

        <form action={removerLoja} className="painel pilha" style={{ borderColor: "var(--perigo)" }}>
          {idLoja}
          <h2>Apagar loja</h2>
          <p className="suave pequeno">Apaga a loja com todos os clientes, carimbos e mensalidades. Não dá pra desfazer. Pra só parar a loja, use Bloquear.</p>
          <label className="check">
            <input type="checkbox" name="confirmar" required />
            <span>Entendo que isso apaga tudo da {loja.nome}.</span>
          </label>
          <button className="btn btn-perigo">Apagar loja</button>
        </form>
      </div>
    </div>
  );
}
