"use client";

import { useEffect, useState } from "react";
import Icone from "./Icone";

// Botões pra mandar um link: WhatsApp (pro número, se tiver), compartilhar (menu do celular) e copiar.
export default function Compartilhar({ url, titulo, telefone }: { url: string; titulo: string; telefone?: string | null }) {
  const [copiado, setCopiado] = useState(false);
  const [podeCompartilhar, setPode] = useState(false);
  useEffect(() => setPode("share" in navigator), []);

  async function compartilhar() {
    try {
      await navigator.share({ title: titulo, text: titulo, url });
    } catch {
      /* cancelado */
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const campo = document.createElement("textarea");
      campo.value = url;
      document.body.appendChild(campo);
      campo.select();
      document.execCommand("copy");
      campo.remove();
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  const d = (telefone || "").replace(/\D/g, "");
  const whatsapp = `https://wa.me/${d ? `55${d}` : ""}?text=${encodeURIComponent(`${titulo}: ${url}`)}`;

  return (
    <div className="linha-acoes">
      <a className="btn btn-whats" href={whatsapp} target="_blank" rel="noreferrer">
        <Icone nome="whats" />
        WhatsApp
      </a>
      {podeCompartilhar && (
        <button type="button" className="btn btn-secundario" onClick={compartilhar}>
          <Icone nome="compartilhar" />
          Compartilhar
        </button>
      )}
      <button type="button" className="btn btn-texto" onClick={copiar}>
        <Icone nome={copiado ? "ok" : "copiar"} />
        {copiado ? "Copiado!" : "Copiar link"}
      </button>
    </div>
  );
}
