import Link from "next/link";
import QRCode from "qrcode";
import {
  buscarCartao,
  buscarCartaoPorId,
  historicoCliente,
  indicadosPor,
  listarClientes,
  Loja,
  premiosEntregues,
  presentesPendentes,
} from "@/lib/db";
import { MENSAGENS_ERRO } from "@/lib/regras";
import { dataCurta, mostrarCodigo, primeiroNome, quando, reais, telefoneBonito, telefoneMascarado } from "@/lib/util";
import Compartilhar from "../../Compartilhar";
import Estacoes from "../../Estacoes";
import Icone from "../../Icone";
import { cadastrarNoBalcao } from "./acoes";
import type { Busca } from "./tipos";

const FILTROS = [
  ["presente", "Com prêmio"],
  ["quase", "Quase lá"],
  ["todos", "Todos"],
] as const;

export default async function AbaClientes({ loja, busca, base }: { loja: Loja; busca: Busca; base: string }) {
  const filtro = FILTROS.some(([f]) => f === busca.filtro) ? busca.filtro! : "todos";
  const termo = (busca.busca || "").trim().slice(0, 40);
  const meta = loja.carimbos_para_premio;
  const p = `/portal/${loja.slug}`;
  const [clientes, contaPresente, contaQuase, contaTodos] = await Promise.all([
    listarClientes(loja.id, filtro, termo, meta),
    listarClientes(loja.id, "presente", "", meta),
    listarClientes(loja.id, "quase", "", meta),
    listarClientes(loja.id, "todos", "", meta),
  ]);
  const contas: Record<string, number> = { presente: contaPresente.length, quase: contaQuase.length, todos: contaTodos.length };
  const aqui = (extra: Record<string, string>) => {
    const q = new URLSearchParams({ aba: "clientes", ...(filtro !== "todos" ? { filtro } : {}), ...(termo ? { busca: termo } : {}), ...extra });
    return `${p}?${q}`;
  };

  // Ficha do cliente aberto
  const aberto = busca.cliente ? await buscarCartao(busca.cliente.toUpperCase().slice(0, 6)) : null;
  const ficha = aberto && aberto.loja_id === loja.id && aberto.cadastro_completo ? aberto : null;
  const [indicador, indicados, historico, entregues, pendentes] = ficha
    ? await Promise.all([
        ficha.indicado_por ? buscarCartaoPorId(ficha.indicado_por) : null,
        indicadosPor(ficha.id),
        historicoCliente(ficha.id),
        premiosEntregues(ficha.id),
        presentesPendentes(ficha.id),
      ])
    : [null, [], [], 0, []];
  const compraram = indicados.filter((i) => i.primeira_compra).length;

  // Cartão recém-cadastrado no balcão
  const novo = busca.novo ? await buscarCartao(busca.novo.toUpperCase().slice(0, 6)) : null;
  const linkNovo = novo && novo.loja_id === loja.id ? `${base}/c/${novo.codigo}/abrir` : null;
  const qrNovo = linkNovo ? await QRCode.toString(linkNovo, { type: "svg", margin: 1, color: { dark: "#0d1b33", light: "#ffffff" } }) : "";

  return (
    <>
      {busca.cadastrar && (
        <section className="painel pilha" aria-labelledby="titulo-balcao">
          <div className="painel-cabeca">
            <div>
              <h2 id="titulo-balcao">Cadastrar no balcão</h2>
              <p className="suave pequeno">Digite nome e celular. A tela mostra o QR do cartão pro cliente ler e salvar no celular dele.</p>
            </div>
            <Link className="btn-icone" href={aqui({})} aria-label="Fechar">
              <Icone nome="fechar" />
            </Link>
          </div>
          <form action={cadastrarNoBalcao} className="pilha">
            <input type="hidden" name="slug" value={loja.slug} />
            <div className="grade-campos">
              <label className="campo">
                Nome do cliente
                <input className="entrada" name="nome" required maxLength={60} autoComplete="off" autoFocus />
              </label>
              <label className="campo">
                Celular com DDD
                <input className="entrada" name="telefone" type="tel" required placeholder="(11) 91234-5678" autoComplete="off" />
              </label>
              {loja.config.privacidade.pedirCpf && (
                <label className="campo">
                  <span>
                    CPF <span className="opcional">(opcional)</span>
                  </span>
                  <input className="entrada" name="cpf" inputMode="numeric" placeholder="000.000.000-00" maxLength={14} autoComplete="off" />
                </label>
              )}
            </div>
            <label className="check">
              <input type="checkbox" name="aceite" required />
              <span>O cliente autorizou a loja a guardar nome e celular pro programa de fidelidade.</span>
            </label>
            {busca.erro && MENSAGENS_ERRO[busca.erro] && <p className="aviso aviso-erro">{MENSAGENS_ERRO[busca.erro]}</p>}
            <div className="linha-acoes">
              <button className="btn btn-primario">Gerar cartão</button>
              <Link className="btn btn-texto" href={aqui({})}>
                Cancelar
              </Link>
            </div>
          </form>
        </section>
      )}

      {novo && linkNovo && (
        <section className="painel" aria-live="polite">
          <div className="qr-cliente">
            <div className="qr-caixa" style={{ border: "1px solid var(--linha)" }} dangerouslySetInnerHTML={{ __html: qrNovo }} />
            <div className="pilha cresce" style={{ minWidth: 240 }}>
              <div className="pilha-p">
                <h2>{busca.ok === "reaberto" ? `${novo.nome} já tinha cartão` : `Cartão de ${novo.nome} pronto`}</h2>
                <p className="suave">Peça pro cliente apontar a câmera do celular pro QR e salvar o cartão. Se preferir, mande o link por WhatsApp.</p>
                <p className="pequeno suave">
                  Cartão {mostrarCodigo(novo.codigo)} · {telefoneBonito(novo.telefone)}
                </p>
              </div>
              <Compartilhar url={linkNovo} titulo={`Oi, ${primeiroNome(novo.nome)}! Seu cartão fidelidade da ${loja.nome}`} telefone={novo.telefone} />
              <div className="linha-acoes">
                <Link className="btn btn-secundario" href={aqui({ cliente: novo.codigo })}>
                  Abrir ficha
                </Link>
                <Link className="btn btn-texto" href={aqui({ cadastrar: "1" })}>
                  Cadastrar outro
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="entre" style={{ flexWrap: "wrap" }}>
        <nav className="segmento" aria-label="Filtro de clientes">
          {FILTROS.map(([f, rotulo]) => (
            <Link key={f} href={`${p}?aba=clientes${f === "todos" ? "" : `&filtro=${f}`}`} aria-current={filtro === f}>
              {rotulo} <span className="suave">{contas[f]}</span>
            </Link>
          ))}
        </nav>
        <form className="busca" action={p} role="search">
          <Icone nome="busca" />
          <input type="hidden" name="aba" value="clientes" />
          {filtro !== "todos" && <input type="hidden" name="filtro" value={filtro} />}
          <input name="busca" defaultValue={termo} placeholder="Nome, celular ou código" aria-label="Buscar cliente" />
        </form>
      </div>

      <div className={ficha ? "com-ficha" : undefined}>
        {clientes.length === 0 ? (
          <section className="painel vazio">
            {termo ? `Ninguém encontrado com "${termo}".` : "Nenhum cliente aqui ainda. Cadastre no balcão ou deixe o QR da loja à vista."}
          </section>
        ) : (
          <div className="pilha" style={{ gap: 10 }}>
            <div className="tabela-envolve">
              <table className="tabela">
                <thead>
                  <tr>
                    <th scope="col">Cliente</th>
                    <th scope="col">Linha de carimbos</th>
                    {!ficha && <th scope="col">Prêmio</th>}
                    {!ficha && <th scope="col" className="dir">Visitas</th>}
                    <th scope="col" className="dir">Gasto total</th>
                    {!ficha && <th scope="col">Última visita</th>}
                  </tr>
                </thead>
                <tbody>
                  {clientes.map((c) => (
                    <tr key={c.id} className={ficha?.id === c.id ? "selecionado" : undefined}>
                      <td>
                        <Link className="nome" href={aqui({ cliente: c.codigo })} aria-current={ficha?.id === c.id ? "true" : undefined}>
                          {c.nome}
                        </Link>
                        <span className="sub">{telefoneMascarado(c.telefone)}</span>
                      </td>
                      <td>
                        <div className="linha" style={{ gap: 10 }}>
                          <Estacoes n={c.carimbos} total={meta} passo={ficha ? 11 : 16} raio={ficha ? 4 : 5} largura={ficha ? 140 : 190} />
                          <span className="pequeno suave numeros">
                            {c.carimbos}/{meta}
                          </span>
                        </div>
                      </td>
                      {!ficha && (
                        <td>
                          {c.presentes > 0 ? (
                            <span className="selo selo-placa">{c.presentes === 1 ? "1 prêmio" : `${c.presentes} prêmios`}</span>
                          ) : (
                            <span className="suave">—</span>
                          )}
                        </td>
                      )}
                      {!ficha && <td className="dir">{c.visitas}</td>}
                      <td className="dir forte">{reais(c.gasto_centavos)}</td>
                      {!ficha && <td className="suave">{quando(c.ultimo_carimbo_em)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="pequeno suave">
              Mostrando {clientes.length} de {contas.todos}
              {clientes.length >= 300 ? " (os 300 que vieram por último)" : ""}. Clique num cliente pra ver a ficha.
            </p>
          </div>
        )}

        {ficha && (
          <aside className="ficha" aria-label={`Ficha de ${ficha.nome}`}>
            <div className="ficha-cabeca">
              <div className="pilha-p cresce" style={{ gap: 4 }}>
                <h2>{ficha.nome}</h2>
                <span className="pequeno suave">
                  {telefoneBonito(ficha.telefone)} · cartão {mostrarCodigo(ficha.codigo)} · cliente desde {dataCurta(ficha.criado_em)}
                </span>
              </div>
              <Link className="btn-icone" href={aqui({})} aria-label="Fechar ficha">
                <Icone nome="fechar" />
              </Link>
            </div>
            <div className="ficha-corpo">
              <div className="pilha-p" style={{ gap: 10 }}>
                <div className="entre pequeno">
                  <strong>
                    {ficha.carimbos} de {meta} carimbos
                  </strong>
                  <span className="suave">{meta - ficha.carimbos === 1 ? "falta 1 para o prêmio" : `faltam ${meta - ficha.carimbos} para o prêmio`}</span>
                </div>
                <Estacoes n={ficha.carimbos} total={meta} passo={42} raio={7} largura={390} />
              </div>

              <div className="numeros-ficha">
                <div>
                  <span>Visitas</span>
                  <strong>{ficha.visitas}</strong>
                </div>
                <div>
                  <span>Gasto total</span>
                  <strong>{reais(ficha.gasto_centavos)}</strong>
                </div>
                <div>
                  <span>Prêmios</span>
                  <strong>{entregues}</strong>
                </div>
              </div>

              {pendentes.length > 0 && (
                <div className="placa" style={{ padding: "10px 14px" }}>
                  <Icone nome="presente" />
                  <span className="cresce">
                    <strong style={{ fontSize: 15 }}>{pendentes.map((x) => x.descricao).join(" · ")}</strong>
                    <span className="pequeno">pra retirar no balcão</span>
                  </span>
                </div>
              )}

              <div className="pilha-p" style={{ gap: 4 }}>
                <h3 className="rotulo-secao">Indicado por</h3>
                {indicador ? (
                  <>
                    <Link className="forte" style={{ fontSize: 16 }} href={aqui({ cliente: indicador.codigo })}>
                      {indicador.nome}
                    </Link>
                    <span className="pequeno suave">
                      {ficha.visitas > 0
                        ? `${primeiroNome(indicador.nome)} ganhou a indicação na 1ª compra de ${primeiroNome(ficha.nome)}.`
                        : `${primeiroNome(indicador.nome)} ganha quando ${primeiroNome(ficha.nome)} fizer a 1ª compra.`}
                    </span>
                  </>
                ) : (
                  <span className="pequeno suave">Ninguém. Chegou sozinho{ficha.origem === "balcao" || ficha.origem === "portal" ? ", cadastrado no balcão" : ""}.</span>
                )}
              </div>

              <div className="pilha-p" style={{ gap: 2 }}>
                <div className="entre" style={{ alignItems: "baseline" }}>
                  <h3 className="rotulo-secao">{indicados.length === 1 ? "Indicou 1 amigo" : `Indicou ${indicados.length} amigos`}</h3>
                  {indicados.length > 0 && (
                    <span className="pequeno suave">
                      {compraram} {compraram === 1 ? "comprou" : "compraram"}
                      {loja.config.indicacao.ativo ? ` · limite ${loja.config.indicacao.limiteMes} por mês` : ""}
                    </span>
                  )}
                </div>
                {indicados.length === 0 ? (
                  <span className="pequeno suave">Ainda ninguém. O link de indicação fica no cartão do cliente.</span>
                ) : (
                  <ul className="lista">
                    {indicados.map((i) => (
                      <li key={i.codigo} className={`pessoa-ind${i.primeira_compra ? " comprou" : ""}`}>
                        <i />
                        <div>
                          <Link className="forte" style={{ color: "var(--tinta)" }} href={aqui({ cliente: i.codigo })}>
                            {i.nome}
                          </Link>
                          <span className="pequeno suave">
                            {i.primeira_compra ? `1ª compra em ${dataCurta(i.primeira_compra)}` : `cadastrou em ${dataCurta(i.criado_em)}, ainda não comprou`}
                          </span>
                        </div>
                        <span className="st">{i.primeira_compra ? "comprou" : "falta comprar"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="pilha-p" style={{ gap: 2 }}>
                <h3 className="rotulo-secao">Últimas visitas</h3>
                {historico.length === 0 ? (
                  <span className="pequeno suave">Ainda não comprou.</span>
                ) : (
                  <ul className="lista historico">
                    {historico.map((h, i) => (
                      <li key={i}>
                        <span className="quando">{quando(h.criado_em).replace(/^há /, "")}</span>
                        <span className="cresce">
                          {h.tipo === "carimbo"
                            ? `+${h.quantidade} carimbo${h.quantidade > 1 ? "s" : ""}`
                            : h.tipo === "presente"
                              ? `Retirou ${h.detalhe}`
                              : `+${h.quantidade} · ${h.detalhe}`}
                          {h.atendente ? <span className="suave"> · {h.atendente}</span> : null}
                        </span>
                        <span className="numeros">{h.valor_centavos ? reais(h.valor_centavos) : ""}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Compartilhar url={`${base}/c/${ficha.codigo}/abrir`} titulo={`Oi, ${primeiroNome(ficha.nome)}! Seu cartão fidelidade da ${loja.nome}`} telefone={ficha.telefone} />
            </div>
          </aside>
        )}
      </div>
    </>
  );
}
