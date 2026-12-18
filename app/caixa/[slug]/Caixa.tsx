"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Html5Qrcode } from "html5-qrcode";
import { sairCaixa } from "./acoes";

type Ficha = {
  codigo: string;
  codigoTela: string;
  nome: string;
  cadastroCompleto: boolean;
  carimbos: number;
  meta: number;
  primeira: boolean;
  ganho: number;
  bonus: number;
  presenteBV: string | null;
  promo: string | null;
  compraMinima: number;
  presentes: { id: string; tipo: string; descricao: string; validoAte: string }[];
};

type Feito = { nome: string; carimbos: number; meta: number; ganho: number; novos_premios: number; valor: string };

const ORIGEM: Record<string, string> = {
  premio: "Cartela completa",
  aniversario: "Aniversário",
  indicacao: "Indicação de amigos",
  boasvindas: "1ª compra",
  volta: "Benefício de volta",
};

const dataBR = (d: string) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

export default function Caixa({ slug, atendente, cor }: { slug: string; atendente: string; cor: string }) {
  const [tela, setTela] = useState<"camera" | "codigo" | "cliente" | "feito">("camera");
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [feito, setFeito] = useState<Feito | null>(null);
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

  function proximo() {
    setFicha(null);
    setFeito(null);
    setValor("");
    setErro(null);
    setTela("camera");
  }

  const pendentes = ficha?.presentes.filter((p) => !entregues.includes(p.id)) ?? [];

  return (
    <main className="pagina">
      <div className="linha">
        <div className="avatar" style={{ background: "#fff", color: "#1c1917" }}>
          {atendente.slice(0, 1).toUpperCase()}
        </div>
        <strong className="cresce">{atendente}</strong>
        <button type="button" className="btn btn-fantasma" style={{ color: "#d6d3d1" }} onClick={() => sairCaixa(slug)}>
          Trocar
        </button>
      </div>

      {erro && <p className="aviso aviso-erro" role="alert">{erro}</p>}

      {tela === "camera" && (
        <>
          <h2>Aponte para o QR do cartão do cliente</h2>
          <div id="leitor" />
          {!cameraLigada && (
            <div className="moldura-camera">
              <div className="pilha-p">
                <span>Abrindo a câmera…</span>
                <button type="button" className="btn btn-secundario" onClick={ligarCamera}>
                  Tentar de novo
                </button>
              </div>
            </div>
          )}
          <button type="button" className="btn btn-secundario btn-grande" onClick={() => setTela("codigo")}>
            Câmera não leu? Digitar código
          </button>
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
          <div>
            <h2>Digitar código do cartão</h2>
            <p className="suave-escuro pequeno">Peça ao cliente o código que aparece embaixo do QR.</p>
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
          <p className="suave-escuro mini centro">6 letras e números · sem 0, O, 1 ou I</p>
          <button type="submit" className="btn btn-primario btn-grande" disabled={ocupado || codigo.length < 7}>
            Buscar cliente
          </button>
          <button type="button" className="btn btn-fantasma" style={{ color: "#d6d3d1" }} onClick={() => setTela("camera")}>
            Voltar pra câmera
          </button>
        </form>
      )}

      {tela === "cliente" && ficha && (
        <>
          <section className="painel pilha">
            <div className="linha">
              <div className="avatar">{ficha.nome.slice(0, 1).toUpperCase()}</div>
              <div className="cresce">
                <strong>{ficha.nome}</strong>
                <div className="pequeno suave">
                  {ficha.codigoTela} · {ficha.carimbos}/{ficha.meta}
                </div>
              </div>
            </div>
            <div className="cartela" style={{ color: cor }}>
              {Array.from({ length: ficha.meta }, (_, i) => (
                <span key={i} className={`carimbo ${i < ficha.carimbos ? "cheio" : ""}`} />
              ))}
            </div>
            {ficha.primeira && ficha.cadastroCompleto && (ficha.bonus > 0 || ficha.presenteBV) && (
              <p className="aviso" style={{ background: "var(--marca-clara)", color: "var(--marca-tinta)" }}>
                1ª compra: {ficha.bonus > 0 ? `+${ficha.bonus} carimbo de boas-vindas entra junto` : `ganha ${ficha.presenteBV}`}
              </p>
            )}
            {ficha.promo && ficha.cadastroCompleto && <p className="aviso aviso-ok">Promoção agora: {ficha.promo}</p>}
          </section>

          {pendentes.length > 0 &&
            pendentes.map((p) => (
              <section key={p.id} className="painel linha" style={{ background: "#dcf5e8" }}>
                <div className="cresce">
                  <strong>{p.descricao}</strong>
                  <div className="pequeno suave">
                    {ORIGEM[p.tipo] ?? p.tipo} · vale até {dataBR(p.validoAte)}
                  </div>
                </div>
                <button type="button" className="btn btn-primario" disabled={ocupado} onClick={() => entregarPresente(p.id)}>
                  Entregar
                </button>
              </section>
            ))}
          {entregues.length > 0 && <p className="aviso aviso-ok">Presente entregue por {atendente}.</p>}

          {ficha.cadastroCompleto ? (
            <>
              <label className="campo" style={{ color: "#fff" }}>
                Valor da compra {ficha.compraMinima > 0 ? `(mínimo R$ ${(ficha.compraMinima / 100).toFixed(2).replace(".", ",")})` : "(opcional)"}
                <input
                  className="entrada entrada-grande"
                  style={{ letterSpacing: 0 }}
                  inputMode="decimal"
                  placeholder="R$ 0,00"
                  value={valor}
                  onChange={(e) => setValor(e.target.value.replace(/[^\d,.]/g, ""))}
                />
              </label>
              <div className="pilulas">
                {["15", "20", "25", "30"].map((v) => (
                  <button key={v} type="button" className="pilula" onClick={() => setValor(`${v},00`)}>
                    R$ {v}
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-primario btn-grande" disabled={ocupado} onClick={confirmar}>
                {ficha.ganho > 1 ? `Confirmar ${ficha.primeira ? "1ª compra " : ""}(+${ficha.ganho} carimbos)` : "Confirmar carimbo"}
              </button>
            </>
          ) : (
            <p className="aviso aviso-erro">
              Esse cliente ainda não concluiu o cadastro, então o cartão não junta carimbos. Peça pra tocar em &quot;Concluir cadastro&quot; no cartão e leia de novo.
            </p>
          )}
          <button type="button" className="btn btn-fantasma" style={{ color: "#d6d3d1" }} onClick={proximo}>
            Cancelar
          </button>
        </>
      )}

      {tela === "feito" && feito && (
        <>
          <section className="painel pilha centro">
            <div className="carimbar" style={{ fontSize: 56, lineHeight: 1 }} aria-hidden="true">
              ✓
            </div>
            <h1>Pronto!</h1>
            <p>
              {feito.nome} ganhou {feito.ganho} carimbo{feito.ganho > 1 ? "s" : ""} e agora tem {feito.carimbos} de {feito.meta}.
            </p>
            {feito.novos_premios > 0 && <p className="aviso aviso-ok">Completou a cartela! O prêmio já está liberado.</p>}
            <p className="suave pequeno">{feito.valor ? `Compra de R$ ${feito.valor} registrada` : "Sem valor de compra informado"}</p>
          </section>
          {pendentes.map((p) => (
            <section key={p.id} className="painel linha" style={{ background: "#dcf5e8" }}>
              <div className="cresce">
                <strong>{p.descricao}</strong>
                <div className="pequeno suave">{ORIGEM[p.tipo] ?? p.tipo}</div>
              </div>
              <button type="button" className="btn btn-primario" disabled={ocupado} onClick={() => entregarPresente(p.id)}>
                Entregar agora
              </button>
            </section>
          ))}
          <button type="button" className="btn btn-primario btn-grande" onClick={proximo}>
            Próximo cliente
          </button>
        </>
      )}
    </main>
  );
}
