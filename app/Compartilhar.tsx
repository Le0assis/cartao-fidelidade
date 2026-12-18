"use client";

import { useState } from "react";

// Botões pra mandar um link pra outro celular: compartilhar (menu do celular),
// WhatsApp e copiar.
export default function Compartilhar({ url, titulo }: { url: string; titulo: string }) {
  const [copiado, setCopiado] = useState(false);

  async function compartilhar() {
    if (navigator.share) {
      try {
        await navigator.share({ title: titulo, text: titulo, url });
        return;
      } catch {
        /* cancelado */
      }
    } else {
      await copiar();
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

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${titulo}: ${url}`)}`;

  return (
    <div className="linha-acoes">
      <button type="button" className="btn btn-primario" onClick={compartilhar}>
        Compartilhar
      </button>
      <a className="btn" style={{ background: "#16a34a", color: "#fff" }} href={whatsapp} target="_blank" rel="noreferrer">
        WhatsApp
      </a>
      <button type="button" className="btn btn-secundario" onClick={copiar}>
        {copiado ? "Copiado!" : "Copiar link"}
      </button>
    </div>
  );
}
