import Link from "next/link";
import { descreverRegra, NOMES_DIAS } from "@/lib/config";
import { listarAlertas, Loja } from "@/lib/db";
import { quando, reais } from "@/lib/util";
import CartaoVisual from "../../CartaoVisual";
import { alternarSecao, apagarDadosCliente, removerRegraHorario, salvarCartao, salvarSecao } from "./acoes";
import Icone from "./Icone";
import { Interruptor } from "./MenuPortal";
import type { Busca } from "./tipos";

type Secao = "cartao" | "boasvindas" | "aniversario" | "sumidos" | "indicacao" | "horarios" | "fraude" | "privacidade";

const ERROS: Record<string, string> = {
  logo: "O logo precisa ser PNG, JPG ou WEBP com até 400 KB.",
  horario: "Escolha pelo menos um dia e um horário de início antes do fim.",
  apagar: "Não achei cliente com esse celular, ou faltou marcar a confirmação.",
};

export default async function AbaCartao({ loja, busca }: { loja: Loja; busca: Busca }) {
  const cfg = loja.config;
  const alertas = await listarAlertas(loja.id, 8);
  const secaoAtual = (busca.secao as Secao) || "cartao";

  const lista: { id: Secao; titulo: string; resumo: string; descricao: string; ligado: boolean | null; icone: Parameters<typeof Icone>[0]["nome"] }[] = [
    { id: "cartao", titulo: "Cartão e prêmio", resumo: `${loja.carimbos_para_premio} carimbos = ${loja.premio} · vale ${loja.validade_premio_dias} dias`, descricao: "Regras, visual e validade do prêmio.", ligado: null, icone: "regras" },
    { id: "boasvindas", titulo: "Primeira compra", resumo: cfg.boasvindas.tipo === "carimbo" ? `+${cfg.boasvindas.carimbos} carimbo na 1ª compra` : "Presente na 1ª compra", descricao: "O que o cliente ganha na primeira compra depois de se cadastrar.", ligado: cfg.boasvindas.ativo, icone: "boasvindas" },
    { id: "aniversario", titulo: "Aniversário", resumo: "Presente e mensagem no dia", descricao: "Mensagem automática no aniversário do cliente, com presente que o atendente entrega.", ligado: cfg.aniversario.ativo, icone: "aniversario" },
    { id: "sumidos", titulo: "Quem sumiu", resumo: `Aviso após ${cfg.sumidos.dias} dias sem visita`, descricao: "Chama de volta quem parou de vir.", ligado: cfg.sumidos.ativo, icone: "sumidos" },
    { id: "indicacao", titulo: "Indique um amigo", resumo: cfg.indicacao.tipo === "carimbo" ? `+${cfg.indicacao.carimbos} carimbo por amigo` : "Promoção à parte", descricao: "Quem indica ganha quando o amigo faz a 1ª compra.", ligado: cfg.indicacao.ativo, icone: "indicacao" },
    { id: "horarios", titulo: "Promoção por horário", resumo: cfg.horarios.regras[0] ? descreverRegra(cfg.horarios.regras[0]).quando : "Nenhuma regra", descricao: "Benefício extra em dias e horários que você escolhe.", ligado: cfg.horarios.ativo, icone: "horarios" },
    { id: "fraude", titulo: "Alerta de fraude", resumo: `${alertas.length} alerta${alertas.length === 1 ? "" : "s"} recente${alertas.length === 1 ? "" : "s"}`, descricao: "Limites e avisos pra você ficar de olho no caixa.", ligado: cfg.fraude.ativo, icone: "fraude" },
    { id: "privacidade", titulo: "Privacidade", resumo: cfg.privacidade.pedirCpf ? "CPF protegido · LGPD" : "LGPD", descricao: "Dados dos clientes e pedidos de exclusão.", ligado: null, icone: "privacidade" },
  ];
  const atual = lista.find((l) => l.id === secaoAtual) ?? lista[0];
  const oculto = (
    <>
      <input type="hidden" name="slug" value={loja.slug} />
      <input type="hidden" name="secao" value={atual.id} />
    </>
  );
  const salvar = (
    <div className="rodape-form">
      <button className="btn btn-primario">Salvar mudanças</button>
      {busca.ok === "1" && <span className="selo selo-ok">Salvo</span>}
    </div>
  );
  const mensagem = (sec: "boasvindas" | "aniversario" | "sumidos", quandoTxt: string) => (
    <div className="grade-campos">
      <div className="pilha">
        <label className="campo">
          Título do aviso
          <input className="entrada" name="titulo" defaultValue={cfg[sec].titulo} maxLength={60} />
        </label>
        <label className="campo">
          Mensagem
          <textarea className="entrada" name="texto" defaultValue={cfg[sec].texto} maxLength={200} />
          <span className="ajuda">Use {"{nome}"} pra colocar o primeiro nome do cliente.</span>
        </label>
      </div>
      <div className="campo">
        Prévia do aviso
        <div className="notificacao">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="logo" src={loja.logo_tipo ? `/api/logo/${loja.slug}` : "/logo-padrao.png"} alt="" />
          <div>
            <div className="mini suave">
              {loja.nome} · {quandoTxt}
            </div>
            <strong>{cfg[sec].titulo.replace(/\{nome\}/gi, "Ana")}</strong>
            <p className="pequeno suave">{cfg[sec].texto.replace(/\{nome\}/gi, "Ana")}</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="secoes">
      <nav className="secoes-nav" aria-label="Seções do cartão">
        {lista.map((l) => (
          <Link key={l.id} href={`/portal/${loja.slug}?aba=cartao&secao=${l.id}`} className="secao-item" aria-current={l.id === atual.id}>
            <span className="txt">
              <strong>{l.titulo}</strong>
              <span>{l.resumo}</span>
            </span>
            {l.ligado === null ? (
              <span className="suave">
                <Icone nome="seta" tamanho={16} />
              </span>
            ) : (
              <span className="linha pequeno suave" style={{ gap: 6 }}>
                <span className={`ponto${l.ligado ? " on" : ""}`} />
                {l.ligado ? "Ligado" : "Desligado"}
              </span>
            )}
          </Link>
        ))}
      </nav>

      <section className="painel pilha">
        <div className="painel-cabeca">
          <div>
            <h2>{atual.titulo}</h2>
            <p className="suave pequeno">{atual.descricao}</p>
          </div>
          {atual.ligado !== null && (
            <form action={alternarSecao}>
              {oculto}
              <Interruptor ligado={atual.ligado} rotulo={`Ligar ou desligar ${atual.titulo}`} />
            </form>
          )}
        </div>
        {busca.erro && ERROS[busca.erro] && <p className="aviso aviso-erro">{ERROS[busca.erro]}</p>}

        {atual.id === "cartao" && (
          <form action={salvarCartao} className="pilha">
            {oculto}
            <div className="cartao-e-previa">
              <div className="pilha">
                <div className="troca">
                  <div className="zona-logo">
                    {loja.logo_tipo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/api/logo/${loja.slug}`} alt="Logo atual" />
                    ) : (
                      <span className="marca-quadrada" style={{ width: "100%", height: "100%", fontSize: 26 }}>
                        {loja.nome.slice(0, 1)}
                      </span>
                    )}
                  </div>
                  <label className="campo">
                    Logo da loja
                    <input className="entrada" type="file" name="logo" accept="image/png,image/jpeg,image/webp" />
                    <span className="ajuda">Quadrado, até 400 KB. Aparece no cartão e nos avisos.</span>
                  </label>
                </div>
                <label className="campo">
                  Nome da promoção
                  <input className="entrada" name="nome_programa" defaultValue={loja.nome_programa} maxLength={40} />
                </label>
                <label className="campo">
                  Prêmio
                  <input className="entrada" name="premio" defaultValue={loja.premio} maxLength={60} />
                </label>
                <div className="grade-campos" style={{ gridTemplateColumns: "1fr 1fr" }}>
                  <label className="campo">
                    Carimbos para ganhar
                    <input className="entrada" name="meta" type="number" min={2} max={20} defaultValue={loja.carimbos_para_premio} />
                  </label>
                  <label className="campo">
                    Prêmio vale por (dias)
                    <input className="entrada" name="validade" type="number" min={1} max={365} defaultValue={loja.validade_premio_dias} />
                  </label>
                  <label className="campo">
                    Compra mínima (opcional)
                    <input className="entrada" name="compra_minima" inputMode="decimal" placeholder="R$ 0,00" defaultValue={loja.compra_minima_centavos ? (loja.compra_minima_centavos / 100).toFixed(2).replace(".", ",") : ""} />
                  </label>
                  <label className="campo">
                    Cor do cartão
                    <input className="entrada" name="cor" type="color" defaultValue={loja.cor_fundo} style={{ padding: 4 }} />
                  </label>
                </div>
                <div className="grade-campos" style={{ gridTemplateColumns: "1fr 1fr" }}>
                  <label className="campo">
                    Instagram (opcional)
                    <input className="entrada" name="instagram" placeholder="@sualoja" defaultValue={cfg.links.instagram ? `@${cfg.links.instagram}` : ""} maxLength={120} />
                  </label>
                  <label className="campo">
                    Site (opcional)
                    <input className="entrada" name="site" inputMode="url" placeholder="sualoja.com.br" defaultValue={cfg.links.site} maxLength={200} />
                  </label>
                </div>
                <span className="ajuda">
                  Opcionais. Aparecem só no cartão web do cliente, não na Google Carteira. Deixe em branco pra não mostrar.
                </span>
              </div>
              <div className="pilha-p">
                <span className="forte pequeno">Prévia do cartão</span>
                <CartaoVisual loja={loja} codigo="K7P2MX" nome="Ana" carimbos={Math.min(4, loja.carimbos_para_premio - 1)} comQr={false} />
                <span className="pequeno suave">É assim que aparece no celular do cliente. Ao salvar, os cartões já salvos na carteira são atualizados sozinhos.</span>
              </div>
            </div>
            {salvar}
          </form>
        )}

        {atual.id === "boasvindas" && (
          <form action={salvarSecao} className="pilha">
            {oculto}
            <div className="campo">
              O que o cliente ganha na 1ª compra
              <div className="opcoes-2">
                <label className="opcao">
                  <input type="radio" name="tipo" value="carimbo" defaultChecked={cfg.boasvindas.tipo === "carimbo"} />
                  <strong>Carimbo extra</strong>
                  <span>A 1ª compra vale carimbos a mais. Simples e sem custo extra.</span>
                </label>
                <label className="opcao">
                  <input type="radio" name="tipo" value="presente" defaultChecked={cfg.boasvindas.tipo === "presente"} />
                  <strong>Presente na 1ª compra</strong>
                  <span>Um brinde que o atendente entrega, ex: cobertura grátis.</span>
                </label>
              </div>
            </div>
            <div className="grade-campos">
              <label className="campo">
                Carimbos extras na 1ª compra
                <input className="entrada" name="carimbos" type="number" min={1} max={5} defaultValue={cfg.boasvindas.carimbos} />
              </label>
              <label className="campo">
                Presente (se escolher presente)
                <input className="entrada" name="presente" defaultValue={cfg.boasvindas.presente} maxLength={60} />
              </label>
            </div>
            <p className="nota">Vale uma vez por pessoa. O atendente vê o aviso &quot;1ª compra&quot; ao ler o QR.</p>
            {mensagem("boasvindas", "logo depois de adicionar o cartão")}
            {salvar}
          </form>
        )}

        {atual.id === "aniversario" && (
          <form action={salvarSecao} className="pilha">
            {oculto}
            <div className="grade-campos">
              <label className="campo">
                Presente de aniversário
                <input className="entrada" name="presente" defaultValue={cfg.aniversario.presente} maxLength={60} />
              </label>
              <label className="campo">
                Vale por (dias)
                <input className="entrada" name="validade" type="number" min={1} max={60} defaultValue={cfg.aniversario.validadeDias} />
              </label>
            </div>
            {mensagem("aniversario", "no dia do aniversário · 10h")}
            {salvar}
          </form>
        )}

        {atual.id === "sumidos" && (
          <form action={salvarSecao} className="pilha">
            {oculto}
            <div className="campo">
              Avisar quem não volta há
              <div className="pilulas">
                {[15, 30, 45, 60].map((d) => (
                  <label key={d} className="pilula">
                    <input type="radio" name="dias" value={d} defaultChecked={cfg.sumidos.dias === d} />
                    {d} dias
                  </label>
                ))}
              </div>
            </div>
            <label className="campo">
              Benefício pra voltar (opcional)
              <input className="entrada" name="beneficio" defaultValue={cfg.sumidos.beneficio} placeholder="Ex: 1 bola extra" maxLength={60} />
              <span className="ajuda">Vira um presente no cartão, válido por 14 dias.</span>
            </label>
            {mensagem("sumidos", `depois de ${cfg.sumidos.dias} dias sem visita`)}
            {salvar}
          </form>
        )}

        {atual.id === "indicacao" && (
          <form action={salvarSecao} className="pilha">
            {oculto}
            <div className="campo">
              Como premiar quem indica
              <div className="opcoes-2">
                <label className="opcao">
                  <input type="radio" name="tipo" value="carimbo" defaultChecked={cfg.indicacao.tipo === "carimbo"} />
                  <strong>Carimbo extra no cartão</strong>
                  <span>Cada amigo que compra vira carimbo pra quem indicou.</span>
                </label>
                <label className="opcao">
                  <input type="radio" name="tipo" value="parte" defaultChecked={cfg.indicacao.tipo === "parte"} />
                  <strong>Promoção à parte</strong>
                  <span>Um prêmio separado, ex: a cada 3 amigos, 1 casquinha grátis.</span>
                </label>
              </div>
            </div>
            <div className="grade-campos">
              <label className="campo">
                Carimbos por amigo que comprar
                <input className="entrada" name="carimbos" type="number" min={1} max={5} defaultValue={cfg.indicacao.carimbos} />
              </label>
              <label className="campo">
                Promoção à parte: a cada quantos amigos
                <input className="entrada" name="a_cada" type="number" min={1} max={20} defaultValue={cfg.indicacao.aCada} />
              </label>
              <label className="campo">
                Prêmio da promoção à parte
                <input className="entrada" name="premio" defaultValue={cfg.indicacao.premio} maxLength={60} />
              </label>
              <label className="campo">
                Limite de indicações premiadas por mês
                <input className="entrada" name="limite" type="number" min={1} max={50} defaultValue={cfg.indicacao.limiteMes} />
              </label>
            </div>
            <p className="nota">Só vale quando o amigo faz a 1ª compra com carimbo liberado pelo atendente.</p>
            {salvar}
          </form>
        )}

        {atual.id === "horarios" && (
          <div className="pilha">
            {cfg.horarios.regras.length === 0 ? (
              <p className="nota">Nenhuma regra ainda. Crie a primeira abaixo.</p>
            ) : (
              <div className="lista">
                {cfg.horarios.regras.map((r, i) => {
                  const d = descreverRegra(r);
                  return (
                    <div className="linha" key={i}>
                      <div className="cresce">
                        <strong>{d.beneficio}</strong>
                        <div className="pequeno suave">{d.quando}</div>
                      </div>
                      <form action={removerRegraHorario}>
                        {oculto}
                        <input type="hidden" name="indice" value={i} />
                        <button className="btn btn-fantasma">Remover</button>
                      </form>
                    </div>
                  );
                })}
              </div>
            )}
            <form action={salvarSecao} className="pilha nota" style={{ color: "var(--tinta)", padding: 18 }}>
              {oculto}
              <h3>Nova regra</h3>
              <div className="pilulas">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <label key={d} className="pilula" style={{ minWidth: 52, justifyContent: "center" }}>
                    <input type="checkbox" name="dias" value={d} />
                    {NOMES_DIAS[d]}
                  </label>
                ))}
              </div>
              <div className="grade-campos" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
                <label className="campo">
                  Das
                  <input className="entrada" type="time" name="de" defaultValue="14:00" />
                </label>
                <label className="campo">
                  Até
                  <input className="entrada" type="time" name="ate" defaultValue="17:00" />
                </label>
                <label className="campo">
                  Benefício
                  <select className="entrada" name="tipo" defaultValue="dobro">
                    <option value="dobro">Carimbo em dobro</option>
                    <option value="mais1">+1 carimbo</option>
                  </select>
                </label>
              </div>
              <div className="linha-acoes">
                <button className="btn btn-primario">Adicionar regra</button>
                {busca.ok === "1" && <span className="selo selo-ok">Regra adicionada</span>}
              </div>
            </form>
          </div>
        )}

        {atual.id === "fraude" && (
          <>
            <form action={salvarSecao} className="pilha">
              {oculto}
              <div className="grade-campos">
                <label className="campo">
                  Máximo de carimbos por cliente no dia
                  <input className="entrada" name="max_dia" type="number" min={0} max={20} defaultValue={cfg.fraude.maxDia} />
                  <span className="ajuda">0 = sem limite</span>
                </label>
                <label className="campo">
                  Minutos entre carimbos do mesmo cliente
                  <input className="entrada" name="intervalo" type="number" min={0} max={240} defaultValue={cfg.fraude.intervaloMin} />
                </label>
                <label className="campo">
                  Avisar se um atendente passar de (carimbos por hora)
                  <input className="entrada" name="max_hora" type="number" min={0} max={500} defaultValue={cfg.fraude.maxHoraAtendente} />
                </label>
                <label className="campo">
                  Avisar compras abaixo de
                  <input className="entrada" name="abaixo" inputMode="decimal" placeholder="R$ 0,00" defaultValue={cfg.fraude.alertaAbaixoCentavos ? (cfg.fraude.alertaAbaixoCentavos / 100).toFixed(2).replace(".", ",") : ""} />
                </label>
              </div>
              {salvar}
            </form>
            <div className="pilha-p">
              <h3>Alertas recentes</h3>
              {alertas.length === 0 ? (
                <p className="nota">Nenhum alerta. Tudo tranquilo no caixa.</p>
              ) : (
                <div className="lista">
                  {alertas.map((a, i) => (
                    <div key={i}>
                      <strong>{a.titulo}</strong>
                      <div className="pequeno suave">
                        {a.detalhe} · {quando(a.criado_em)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {atual.id === "privacidade" && (
          <>
            <form action={salvarSecao} className="pilha">
              {oculto}
              {(
                [
                  ["pedirCpf", "Pedir CPF no cadastro", "Garante 1 cartão por pessoa. Você não vê o CPF.", cfg.privacidade.pedirCpf],
                  ["pedirAniversario", "Pedir aniversário", "Só dia e mês, opcional pro cliente.", cfg.privacidade.pedirAniversario],
                ] as const
              ).map(([id, titulo, desc, on]) => (
                <label key={id} className="check">
                  <input type="checkbox" name={id} defaultChecked={on} />
                  <span>
                    <strong>{titulo}</strong>
                    <span className="suave" style={{ display: "block" }}>
                      {desc}
                    </span>
                  </span>
                </label>
              ))}
              <label className="campo">
                E-mail pra pedidos de dados dos clientes (LGPD)
                <input className="entrada" name="email" type="email" defaultValue={loja.email_contato ?? ""} placeholder="contato@sualoja.com.br" />
              </label>
              <div className="linha-acoes">
                <button className="btn btn-primario">Salvar</button>
                <a className="btn btn-fantasma" href={`/privacidade?loja=${loja.slug}`} target="_blank" rel="noreferrer">
                  Ver política de privacidade
                </a>
                {busca.ok === "1" && <span className="selo selo-ok">Salvo</span>}
              </div>
            </form>
            <form action={apagarDadosCliente} className="pilha nota" style={{ color: "var(--tinta)", padding: 18 }}>
              {oculto}
              <h3>Apagar dados de um cliente</h3>
              <p className="suave pequeno">Apaga o cartão, os carimbos e os presentes. Não dá pra desfazer.</p>
              <label className="campo">
                Celular do cliente
                <input className="entrada" name="telefone" type="tel" placeholder="(11) 91234-5678" />
              </label>
              <label className="check">
                <input type="checkbox" name="confirmar" />
                <span>Confirmo que o cliente pediu a exclusão dos dados.</span>
              </label>
              <div className="linha-acoes">
                <button className="btn btn-perigo">Apagar dados</button>
                {busca.ok === "apagado" && <span className="selo selo-ok">Dados apagados</span>}
              </div>
            </form>
          </>
        )}
        {atual.id === "fraude" || atual.id === "cartao" ? null : (
          atual.ligado === false && <p className="aviso aviso-atencao">Esta automação está desligada. Ligue no interruptor acima.</p>
        )}
        {atual.id === "cartao" && loja.compra_minima_centavos > 0 && (
          <p className="mini suave">Compras abaixo de {reais(loja.compra_minima_centavos)} não ganham carimbo.</p>
        )}
      </section>
    </div>
  );
}
