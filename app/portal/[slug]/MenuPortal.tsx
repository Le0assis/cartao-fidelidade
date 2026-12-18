"use client";
// Botões do portal que rodam no navegador: abrir o menu no celular e trocar o tema.
import { useEffect, useState } from "react";

export function BotaoMenu() {
  return (
    <button
      type="button"
      className="btn-icone menu-movel"
      aria-label="Abrir menu"
      onClick={() => document.querySelector(".portal")?.classList.toggle("menu-aberto")}
    >
      <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
  );
}

export function BotaoTema() {
  const [escuro, setEscuro] = useState(false);
  useEffect(() => setEscuro(document.documentElement.dataset.tema === "escuro"), []);
  return (
    <button
      type="button"
      className="btn-icone"
      aria-label={escuro ? "Mudar para modo claro" : "Mudar para modo escuro"}
      onClick={() => {
        const novo = escuro ? "claro" : "escuro";
        document.documentElement.dataset.tema = novo;
        localStorage.setItem("tema", novo);
        setEscuro(!escuro);
      }}
    >
      <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d={
            escuro
              ? "M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10"
              : "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8"
          }
        />
      </svg>
    </button>
  );
}

// Interruptor que envia o formulário em volta dele
export function Interruptor({ ligado, rotulo }: { ligado: boolean; rotulo: string }) {
  return <button type="submit" className="switch" role="switch" aria-checked={ligado} aria-label={rotulo} />;
}
