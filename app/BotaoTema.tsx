"use client";
// Troca entre o tema claro e o escuro (fica salvo neste aparelho).
import { useEffect, useState } from "react";
import Icone from "./Icone";

export default function BotaoTema({ className = "btn-icone" }: { className?: string }) {
  const [escuro, setEscuro] = useState(false);
  useEffect(() => setEscuro(document.documentElement.dataset.tema === "escuro"), []);
  return (
    <button
      type="button"
      className={className}
      aria-label={escuro ? "Usar tema claro" : "Usar tema escuro"}
      title={escuro ? "Tema claro" : "Tema escuro"}
      onClick={() => {
        const novo = escuro ? "claro" : "escuro";
        document.documentElement.dataset.tema = novo;
        localStorage.setItem("tema", novo);
        setEscuro(!escuro);
      }}
    >
      <Icone nome={escuro ? "sol" : "lua"} />
    </button>
  );
}
