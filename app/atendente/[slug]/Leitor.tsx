"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Html5Qrcode } from "html5-qrcode";

type Resultado = {
  nome: string;
  carimbos: number;
  meta: number;
  premio: string;
  podeResgatar: boolean;
  codigo: string;
  acao: "carimbo" | "resgate";
};

export default function Leitor({ slug }: { slug: string }) {
  const camera = useRef<Html5Qrcode | null>(null);
  const ocupado = useRef(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const [manual, setManual] = useState("");

  const enviar = useCallback(
    async (codigo: string, acao: "carimbo" | "resgate") => {
      if (ocupado.current) return;
      ocupado.current = true;
      setErro(null);
      try {
        const resp = await fetch("/api/carimbo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, codigo, acao }),
        });
        const dados = await resp.json();
        if (!resp.ok) {
          setErro(dados.erro || "Não deu certo.");
          setResultado(null);
          if (resp.status === 401) window.location.reload();
        } else {
          setResultado(dados);
          if (navigator.vibrate) navigator.vibrate(120);
        }
      } catch {
        setErro("Sem conexão. Tente de novo.");
      } finally {
        ocupado.current = false;
      }
    },
    [slug],
  );

  const pararCamera = useCallback(async () => {
    if (camera.current?.isScanning) await camera.current.stop();
    setLendo(false);
  }, []);

  const ligarCamera = useCallback(async () => {
    setResultado(null);
    setErro(null);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (!camera.current) camera.current = new Html5Qrcode("leitor");
      await camera.current.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (texto) => {
          await pararCamera();
          await enviar(texto, "carimbo");
        },
        () => {},
      );
      setLendo(true);
    } catch {
      setErro("Não consegui abrir a câmera. Permita o acesso à câmera ou digite o código abaixo.");
    }
  }, [enviar, pararCamera]);

  useEffect(() => {
    return () => {
      if (camera.current?.isScanning) camera.current.stop().catch(() => {});
    };
  }, []);

  return (
    <div className="caixa">
      <div id="leitor" />

      {!lendo && (
        <button type="button" onClick={ligarCamera}>
          {resultado || erro ? "Próximo cliente" : "Ler QR do cliente"}
        </button>
      )}
      {lendo && (
        <button type="button" className="secundario" onClick={pararCamera}>
          Cancelar
        </button>
      )}

      {erro && <p className="aviso erro">{erro}</p>}

      {resultado && (
        <div className={`aviso ok`}>
          {resultado.acao === "resgate" ? (
            <p>Prêmio entregue para {resultado.nome}! Saldo: {resultado.carimbos} carimbos.</p>
          ) : (
            <p>
              Carimbo dado para {resultado.nome}: {Math.min(resultado.carimbos, resultado.meta)}/{resultado.meta}.
            </p>
          )}
          {resultado.podeResgatar && (
            <button type="button" onClick={() => enviar(resultado.codigo, "resgate")}>
              Entregar prêmio: {resultado.premio}
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (manual.trim()) enviar(manual.trim(), "carimbo");
          setManual("");
        }}
      >
        <label htmlFor="manual">Ou digite o código do cartão</label>
        <input id="manual" type="text" value={manual} onChange={(e) => setManual(e.target.value.toUpperCase())} autoCapitalize="characters" />
        <button type="submit" className="secundario">
          Dar carimbo
        </button>
      </form>
    </div>
  );
}
