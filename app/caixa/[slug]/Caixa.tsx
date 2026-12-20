"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Html5Qrcode } from "html5-qrcode";
import BotaoTema from "../../BotaoTema";
import Icone from "../../Icone";
import { sairCaixa } from "./acoes";

type Ficha = {
  codigo: string;
  codigoTela: string;
  nome: string;
  cadastroCompleto: boolean;
  carimbos: number;
  meta: number;
  visitas: number;
  primeira: boolean;
  ganho: number;
  bonus: number;
  presenteBV: string | null;
  promo: string | null;
  compraMinima: number;
  presentes: { id: string; tipo: string; descricao: string; validoAte: string }[];
};

type Feito = { nome: string; carimbos: number; meta: number; ganho: number; novos_premios: number; valor: string };

type Cadastrado = { codigo: string; codigoTela: string; nome: string; telefone: string; reaberto: boolean; url: string; qr: string; mensagem: string };

const ORIGEM: Record<string, string> = {
  premio: "Fim da linha",
  aniversario: "Aniversário",
  indicacao: "Indicação de amigos",
  boasvindas: "1ª compra",
  volta: "Benefício de volta",
};

const dataBR = (d: string) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

// Linha de carimbos (mesmo desenho do portal), feita aqui pra rodar no navegador
function Linha({ n, total }: { n: number; total: number }) {
  const r = 7;
  const W = 340;
  const p = total > 1 ? (W - 2 * r - 4) / (total - 1) : 0;
  const feitos = Math.min(n, total);
  return (
    <svg className="estacoes" width="100%" viewBox={`0 0 ${W} ${2 * r + 4}`} role="img" aria-label={`${feitos} de ${total} carimbos`}>
      <line className="trilho" x1={r + 2} y1={r + 2} x2={r + 2 + (total - 1) * p} y2={r + 2} strokeWidth={3} />
      {feitos > 1 && <line className="feito" x1={r + 2} y1={r + 2} x2={r + 2 + (feitos - 1) * p} y2={r + 2} strokeWidth={3} />}
      {Array.from({ length: total }, (_, i) => {
        const fim = i === total - 1;
        const on = i < feitos;
        return <circle key={i} className={fim ? (on ? "fim-on" : "fim-off") : on ? "on" : "off"} cx={r + 2 + i * p} cy={r + 2} r={fim ? r : on ? r - 1 : r - 1.5} strokeWidth={on && !fim ? 0 : 2} />;
      })}
    </svg>
  );
}

export default function Caixa({ slug, atendente, loja, logo, pedirCpf }: { slug: string; atendente: string; loja: string; logo: string | null; pedirCpf: boolean }) {
  const [tela, setTela] = useState<"camera" | "codigo" | "cliente" | "feito" | "balcao" | "cadastrado">("camera");
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [feito, setFeito] = useState<Feito | null>(null);
  const [cadastrado, setCadastrado] = useState<Cadastrado | null>(null);
  const [entregues, setEntregues] = useState<string[]>([]);
  const [valor, setValor] = useState("");
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [cameraLigada, setCameraLigada] = useState(false);
  const camera = useRef<Html5Qrcode | null>(null);
  const lendo = useRef(false);

  const chamar = useCallback(
    async (corpo: Record<string, unknown>) => {
      setOcupado(true);
      setErro(null);
      try {
        const r = await fetch(`/api/caixa/${slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
        const dados = await r.json();
        if (r.status === 401) window.location.reload();
        if (!r.ok) {
          setErro(dados.erro || "Não deu certo.");
          navigator.vibrate?.([60, 60, 60]);
          return null;
        }
        return dados;
      } catch {
        setErro("Sem conexão. Tente de novo.");
        return null;
      } finally {
        setOcupado(false);
      }
    },
    [slug],
  );

  const pararCamera = useCallback(async () => {
    try {
      if (camera.current?.isScanning) await camera.current.stop();
    } catch {}
    setCameraLigada(false);
  }, []);

  const abrirCliente = useCallback(
    async (texto: string) => {
      const dados = await chamar({ acao: "ficha", codigo: texto });
      if (dados) {
        setFicha(dados);
        setEntregues([]);
        setValor("");
        setTela("cliente");
        navigator.vibrate?.(80);
      }
    },
    [chamar],
  );

  const ligarCamera = useCallback(async () => {
    setErro(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (!camera.current) camera.current = new Html5Qrcode("leitor", { verbose: false });
      await camera.current.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 230, height: 230 }, aspectRatio: 1 },
        async (texto) => {
          if (lendo.current) return;
          lendo.current = true;
          await pararCamera();
          await abrirCliente(texto);
          lendo.current = false;
        },
        () => {},
      );
      setCameraLigada(true);
    } catch {
      setErro("Não consegui abrir a câmera. Permita o acesso ou digite o código do cartão.");
    }
  }, [abrirCliente, pararCamera]);

  useEffect(() => {
    if (tela === "camera") ligarCamera();
    else pararCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tela]);

  useEffect(() => () => void pararCamera(), [pararCamera]);

  async function confirmar() {
    if (!ficha) return;
    const dados = await chamar({ acao: "carimbo", codigo: ficha.codigo, valor });
    if (dados) {
      setFeito({ nome: dados.nome, carimbos: dados.carimbos, meta: dados.meta, ganho: dados.ganho, novos_premios: dados.novos_premios, valor });
      setFicha(dados.ficha);
      setTela("feito");
      navigator.vibrate?.(120);
    }
  }

  async function entregarPresente(id: string) {
    if (!ficha) return;
    const dados = await chamar({ acao: "presente", codigo: ficha.codigo, presenteId: id });
    if (dados) {
      setEntregues((e) => [...e, id]);
      navigator.vibrate?.(80);
    }
  }

  async function cadastrar(form: HTMLFormElement) {
    const f = new FormData(form);
    const dados = await chamar({
      acao: "cadastrar",
      nome: f.get("nome"),
      telefone: f.get("telefone"),
      cpf: f.get("cpf") || "",
      aceite: f.get("aceite") === "on",
    });
    if (dados) {
      setCadastrado(dados);
      setTela("cadastrado");
      navigator.vibrate?.(80);
    }
  }

  function ir(t: typeof tela) {
    setErro(null);
    setTela(t);
  }

  function proximo() {
    setFicha(null);
    setFeito(null);
    setCadastrado(null);
    setValor("");
    ir("camera");
  }

  const pendentes = ficha?.presentes.filter((p) => !entregues.includes(p.id)) ?? [];

  const presentesUI = pendentes.map((p) => (
    <section key={p.id} className="placa">
      <Icone nome="presente" />
      <div className="cresce">
        <strong>{p.descricao}</strong>
        <span className="pequeno">
          {ORIGEM[p.tipo] ?? p.tipo} · vale até {dataBR(p.validoAte)}
        </span>
      </div>
      <button type="button" className="btn" disabled={ocupado} onClick={() => entregarPresente(p.id)}>
        Entregar
      </button>
    </section>
  ));

  return (
    <>
      <header className="barra-topo">
        <span className="marca-quadrada">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo ? <img src={logo} alt="" /> : atendente.slice(0, 1).toUpperCase()}
        </span>
        <span style={{ minWidth: 0, lineHeight: 1.2 }}>
          <strong style={{ display: "block" }}>{atendente}</strong>
          <span style={{ fontSize: 12, opacity: 0.8 }}>{loja}</span>
        </span>
        <span style={{ marginLeft: "auto", display: "flex", gap: 4, alignItems: "center" }}>
          <BotaoTema />
          <button type="button" className="btn-borda-clara" style={{ marginLeft: 0 }} onClick={() => sairCaixa(slug)}>
            Trocar atendente
          </button>
        </span>
      </header>

      <main className="pagina">
        {erro && (
          <p className="aviso aviso-erro" role="alert">
            {erro}
          </p>
        )}

        {tela === "camera" && (
          <>
            <h2>Aponte para o QR do cartão</h2>
            <div id="leitor" />
            {!cameraLigada && (
              <div className="moldura-camera">
                <div className="pilha-p" style={{ alignItems: "center" }}>
                  <span>Abrindo a câmera…</span>
                  <button type="button" className="btn btn-secundario" onClick={ligarCamera}>
                    Tentar de novo
                  </button>
                </div>
              </div>
            )}
            <div className="atalhos">
              <button type="button" className="btn btn-secundario" onClick={() => ir("codigo")}>
                Digitar código
              </button>
              <button type="button" className="btn btn-secundario" onClick={() => ir("balcao")}>
                <Icone nome="mais" />
                Cadastrar
              </button>
            </div>
            <p className="pequeno suave centro">Cliente sem cartão? Toque em Cadastrar: você digita nome e celular e ele lê o QR pra salvar.</p>
          </>
        )}

        {tela === "codigo" && (
          <form
            className="pilha"
            onSubmit={(e) => {
              e.preventDefault();
              if (codigo.replace("-", "").length === 6) abrirCliente(codigo);
            }}
          >
            <div className="pilha-p">
              <h2>Digitar código do cartão</h2>
              <p className="suave pequeno">Peça ao cliente o código que aparece ao lado do QR.</p>
            </div>
            <input
              className="entrada entrada-grande"
              value={codigo}
              autoFocus
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="K7P-2MX"
              aria-label="Código do cartão"
              onChange={(e) => {
                const limpo = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
                setCodigo(limpo.length > 3 ? `${limpo.slice(0, 3)}-${limpo.slice(3)}` : limpo);
              }}
            />
            <p className="suave mini centro">6 letras e números · sem 0, O, 1 ou I</p>
            <button type="submit" className="btn btn-primario btn-grande" disabled={ocupado || codigo.length < 7}>
              Buscar cliente
            </button>
            <button type="button" className="btn btn-texto" onClick={() => ir("camera")}>
              Voltar pra câmera
            </button>
          </form>
        )}

        {tela === "balcao" && (
          <form
            className="pilha"
            onSubmit={(e) => {
              e.preventDefault();
              cadastrar(e.currentTarget);
            }}
          >
            <div className="pilha-p">
              <h2>Cadastrar no balcão</h2>
              <p className="suave pequeno">Digite os dados do cliente. Depois ele lê o QR no celular dele e salva o cartão.</p>
            </div>
            <label className="campo">
              Nome do cliente
              <input className="entrada" name="nome" required maxLength={60} autoComplete="off" autoFocus />
            </label>
            <label className="campo">
              Celular com DDD
              <input className="entrada" name="telefone" type="tel" inputMode="tel" required placeholder="(11) 91234-5678" autoComplete="off" />
            </label>
            {pedirCpf && (
              <label className="campo">
                <span>
                  CPF <span className="opcional">(opcional)</span>
                </span>
                <input className="entrada" name="cpf" inputMode="numeric" placeholder="000.000.000-00" maxLength={14} autoComplete="off" />
              </label>
            )}
            <label className="check">
              <input type="checkbox" name="aceite" required />
              <span>O cliente autorizou a loja a guardar nome e celular pro programa de fidelidade.</span>
            </label>
            <button type="submit" className="btn btn-primario btn-grande" disabled={ocupado}>
              {ocupado ? "Gerando…" : "Gerar cartão"}
            </button>
            <button type="button" className="btn btn-texto" onClick={() => ir("camera")}>
              Cancelar
            </button>
          </form>
        )}

        {tela === "cadastrado" && cadastrado && (
          <>
            <section className="painel pilha centro" style={{ alignItems: "center" }}>
              <h2>{cadastrado.reaberto ? `${cadastrado.nome} já tinha cartão` : `Cartão de ${cadastrado.nome} pronto`}</h2>
              <p className="suave pequeno">Peça pro cliente apontar a câmera do celular pro QR e salvar o cartão.</p>
              <div className="qr-caixa" style={{ width: 230 }} dangerouslySetInnerHTML={{ __html: cadastrado.qr }} />
              <span className="forte" style={{ letterSpacing: "0.06em", fontSize: 20 }}>
                {cadastrado.codigoTela}
              </span>
            </section>
            <a
              className="btn btn-whats btn-grande"
              href={`https://wa.me/55${cadastrado.telefone}?text=${encodeURIComponent(`${cadastrado.mensagem}: ${cadastrado.url}`)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Icone nome="whats" />
              Mandar o link por WhatsApp
            </a>
            <button type="button" className="btn btn-primario btn-grande" disabled={ocupado} onClick={() => abrirCliente(cadastrado.codigo)}>
              Dar carimbo agora
            </button>
            <button type="button" className="btn btn-texto" onClick={proximo}>
              Próximo cliente
            </button>
          </>
        )}

        {tela === "cliente" && ficha && (
          <>
            <section className="painel pilha" style={{ padding: 16 }}>
              <div className="entre" style={{ alignItems: "baseline" }}>
                <strong style={{ fontSize: 20 }}>{ficha.nome}</strong>
                <span className="pequeno suave">{ficha.codigoTela}</span>
              </div>
              <Linha n={ficha.carimbos} total={ficha.meta} />
              <span className="pequeno suave">
                {ficha.carimbos} de {ficha.meta} carimbos · {ficha.visitas === 0 ? "1ª visita" : `${ficha.visitas + 1}ª visita`}
              </span>
            </section>

            {presentesUI}
            {entregues.length > 0 && <p className="aviso aviso-ok">Presente entregue por {atendente}.</p>}

            {ficha.cadastroCompleto ? (
              <>
                <label className="campo">
                  <span>
                    Valor da compra{" "}
                    <span className="opcional">
                      {ficha.compraMinima > 0 ? `(mínimo R$ ${(ficha.compraMinima / 100).toFixed(2).replace(".", ",")})` : "(opcional)"}
                    </span>
                  </span>
                  <input
                    className="entrada entrada-valor"
                    inputMode="decimal"
                    placeholder="R$ 0,00"
                    value={valor}
                    onChange={(e) => setValor(e.target.value.replace(/[^\d,.]/g, ""))}
                  />
                </label>
                <div className="valores">
                  {["15", "20", "25", "30"].map((v) => (
                    <button key={v} type="button" onClick={() => setValor(`${v},00`)}>
                      R$ {v}
                    </button>
                  ))}
                </div>
                {ficha.primeira && (ficha.bonus > 0 || ficha.presenteBV) && (
                  <p className="nota" style={{ color: "var(--tinta)", display: "flex", gap: 10, alignItems: "center" }}>
                    <Icone nome="boasvindas" />
                    <span>1ª compra: {ficha.bonus > 0 ? `+${ficha.bonus} de boas-vindas entra junto` : `ganha ${ficha.presenteBV}`}</span>
                  </p>
                )}
                {ficha.promo && (
                  <p className="nota" style={{ color: "var(--tinta)", display: "flex", gap: 10, alignItems: "center" }}>
                    <Icone nome="ok" />
                    <span>
                      {ficha.promo}: esta compra vale <strong>{ficha.ganho - ficha.bonus} carimbos</strong>
                    </span>
                  </p>
                )}
                <button type="button" className="btn btn-primario btn-grande" disabled={ocupado} onClick={confirmar}>
                  {ocupado ? "Confirmando…" : ficha.ganho > 1 ? `Confirmar ${ficha.ganho} carimbos` : "Confirmar carimbo"}
                </button>
              </>
            ) : (
              <p className="aviso aviso-erro">Esse cartão é da versão antiga e não tem cadastro. Cadastre o cliente pelo botão Cadastrar.</p>
            )}
            <button type="button" className="btn btn-texto" onClick={proximo}>
              Cancelar
            </button>
          </>
        )}

        {tela === "feito" && feito && (
          <>
            <section className="painel pilha centro" style={{ alignItems: "center" }}>
              <span className="selo-feito carimbar">
                <Icone nome="ok" />
              </span>
              <h1 style={{ fontSize: 30 }}>Pronto!</h1>
              <p>
                {feito.nome} ganhou {feito.ganho} carimbo{feito.ganho > 1 ? "s" : ""} e agora tem {feito.carimbos} de {feito.meta}.
              </p>
              <Linha n={feito.carimbos} total={feito.meta} />
              {feito.novos_premios > 0 && <p className="aviso aviso-ok">Chegou ao fim da linha! O prêmio já está liberado.</p>}
              <p className="suave pequeno">{feito.valor ? `Compra de R$ ${feito.valor} registrada` : "Sem valor de compra informado"}</p>
            </section>
            {presentesUI}
            <button type="button" className="btn btn-primario btn-grande" onClick={proximo}>
              Próximo cliente
            </button>
          </>
        )}
      </main>
    </>
  );
}
