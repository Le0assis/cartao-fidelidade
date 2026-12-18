"use client";

import { useState, useTransition } from "react";
import { entrarCaixa } from "./acoes";

export default function EntrarCaixa({ slug, loja, atendentes }: { slug: string; loja: string; atendentes: { id: string; nome: string }[] }) {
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
    <main className="pagina" style={{ justifyContent: "center" }}>
      <div className="centro pilha-p">
        <div className="avatar" style={{ margin: "0 auto", background: "#fff", color: "#1c1917" }}>
          {loja.slice(0, 1).toUpperCase()}
        </div>
        <p className="suave-escuro pequeno">Caixa · {loja}</p>
        <h1>Quem está no caixa?</h1>
      </div>

      {atendentes.length === 0 ? (
        <p className="aviso aviso-erro">Nenhum atendente cadastrado. O dono da loja cadastra na aba Equipe do portal.</p>
      ) : (
        <>
          <div className="linha" style={{ flexWrap: "wrap" }}>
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

          <p className="centro suave-escuro">PIN de {nome}</p>
          <div className="bolinhas-pin" aria-label={`${pin.length} de 4 números digitados`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i < pin.length ? "on" : ""} />
            ))}
          </div>
          <p className="centro pequeno" role="status" style={{ minHeight: 20, color: erro ? "#ff8a80" : "#a8a29e" }}>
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
              ⌫
            </button>
          </div>
        </>
      )}
    </main>
  );
}
