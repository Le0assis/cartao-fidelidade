// Imagem da cartela de carimbos que aparece no cartão da Google Wallet.
// Recebe tudo pela URL (?n=carimbos&m=meta&cor=hex): não lê o banco e pode ficar em cache pra sempre.
import { ImageResponse } from "next/og";

const LARGURA = 1032;
const ALTURA = 336;

function Visto({ cor, tamanho }: { cor: string; tamanho: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function Presente({ cor, tamanho }: { cor: string; tamanho: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 12v9H4v-9" />
      <path d="M2 7h20v5H2z" />
      <path d="M12 21V7" />
      <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
      <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
    </svg>
  );
}

// Texto escuro ou claro, conforme a cor de fundo
function corDoTraco(hex: string) {
  const n = parseInt(hex, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 170 ? "#1f1f1f" : "#ffffff";
}

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const meta = Math.min(20, Math.max(2, Number(p.get("m")) || 10));
  const n = Math.min(meta, Math.max(0, Number(p.get("n")) || 0));
  const cor = /^[0-9a-f]{6}$/i.test(p.get("cor") || "") ? p.get("cor")! : "6d28d9";
  const fundo = `#${cor}`;
  const traco = corDoTraco(cor);

  const porLinha = meta > 10 ? Math.ceil(meta / 2) : meta;
  const linhas = Math.ceil(meta / porLinha);
  const espaco = 18;
  const tamanho = Math.floor(Math.min((LARGURA - 96 - espaco * (porLinha - 1)) / porLinha, (ALTURA - 72 - espaco * (linhas - 1)) / linhas, 120));

  const bolinhas = Array.from({ length: meta }, (_, i) => {
    const cheio = i < n;
    const ultimo = i === meta - 1;
    return (
      <div
        key={i}
        style={{
          width: tamanho,
          height: tamanho,
          borderRadius: tamanho,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: cheio ? traco : "transparent",
          border: cheio ? "none" : `${Math.max(3, tamanho / 22)}px dashed ${traco}`,
          opacity: cheio || ultimo ? 1 : 0.55,
        }}
      >
        {cheio ? <Visto cor={fundo} tamanho={tamanho * 0.55} /> : ultimo ? <Presente cor={traco} tamanho={tamanho * 0.5} /> : null}
      </div>
    );
  });

  const grade = Array.from({ length: linhas }, (_, l) => (
    <div key={l} style={{ display: "flex", gap: espaco }}>
      {bolinhas.slice(l * porLinha, (l + 1) * porLinha)}
    </div>
  ));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: espaco,
          background: fundo,
        }}
      >
        {grade}
      </div>
    ),
    {
      width: LARGURA,
      height: ALTURA,
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    },
  );
}
