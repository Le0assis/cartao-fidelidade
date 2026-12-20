"use client";

import { useState, useTransition } from "react";
import Icone from "../../Icone";
import { entrarCaixa } from "./acoes";

export default function EntrarCaixa({
  slug,
  loja,
  logo,
  atendentes,
}: {
  slug: string;
  loja: string;
  logo: string | null;
  atendentes: { id: string; nome: string }[];
}) {
  const [quem, setQuem] = useState(atendentes[0]?.id ?? "");
  const [pin, setPin] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const nome = atendentes.find((a) => a.id === quem)?.nome ?? "";

  function digitar(d: string) {
    if (enviando) return;
    setErro(null);
    const novo = (pin + d).slice(0, 4);
    setPin(novo);
    if (novo.length === 4) {
      iniciar(async () => {
        const r = await entrarCaixa(slug, quem, novo);
        if (r?.erro) {
          setErro(r.erro);
          setPin("");
          navigator.vibrate?.([60, 60, 60]);
        }
      });
    }
  }

  return (
    <>
      <header className="barra-topo">
        <span className="marca-quadrada">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo ? <img src={logo} alt="" /> : loja.slice(0, 1).toUpperCase()}
        </span>
        <strong>{loja}</strong>
        <span style={{ marginLeft: "auto", fontSize: 13, opacity: 0.85 }}>App do caixa</span>
      </header>
      <main className="pagina">
        <h1 style={{ fontSize: 28 }}>Quem está no caixa?</h1>

        {atendentes.length === 0 ? (
          <p className="aviso aviso-erro">Nenhum atendente cadastrado. O dono da loja cadastra na aba Equipe do portal.</p>
        ) : (
          <>
            <div className="linha" style={{ flexWrap: "wrap", gap: 8 }}>
              {atendentes.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="pessoa"
                  aria-pressed={a.id === quem}
                  onClick={() => {
                    setQuem(a.id);
                    setPin("");
                    setErro(null);
                  }}
                >
                  {a.nome}
                </button>
              ))}
            </div>

            <p className="centro suave">PIN de {nome}</p>
            <div className="bolinhas-pin" aria-label={`${pin.length} de 4 números digitados`}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={i < pin.length ? "on" : ""} />
              ))}
            </div>
            <p className="centro pequeno" role="status" style={{ minHeight: 20, color: erro ? "var(--perigo)" : "var(--suave)", fontWeight: erro ? 700 : 400 }}>
              {erro ?? (enviando ? "Entrando…" : "Digite os 4 números")}
            </p>

            <div className="teclado">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button key={d} type="button" className="tecla" onClick={() => digitar(d)}>
                  {d}
                </button>
              ))}
              <button type="button" className="tecla" disabled aria-hidden="true" tabIndex={-1} />
              <button type="button" className="tecla" onClick={() => digitar("0")}>
                0
              </button>
              <button type="button" className="tecla" aria-label="Apagar" onClick={() => setPin(pin.slice(0, -1))}>
                <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 5h11v14H9l-6-7zM12.5 9.5l5 5M17.5 9.5l-5 5" />
                </svg>
              </button>
            </div>
            <p className="centro mini suave">
              <Icone nome="cadeado" tamanho={14} /> Cada atendente tem o próprio PIN. Os carimbos ficam registrados no nome de quem liberou.
            </p>
          </>
        )}
      </main>
    </>
  );
}
