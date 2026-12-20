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

  // Desenho "Linha": cada carimbo é uma estação; a última (amarela) é o prêmio.
  const amarelo = "#f6b800";
  const margem = 70;
  const passo = (LARGURA - 2 * margem) / (meta - 1);
  const raio = Math.max(16, Math.min(34, passo * 0.32));
  const meio = ALTURA / 2;
  const feitoAte = n > 0 ? margem + (n - 1) * passo : margem;

  const estacoes = Array.from({ length: meta }, (_, i) => {
    const cheio = i < n;
    const ultimo = i === meta - 1;
    const r = ultimo ? raio * 1.35 : raio;
    return (
      <div
        key={i}
        style={{
          position: "absolute",
          left: margem + i * passo - r,
          top: meio - r,
          width: r * 2,
          height: r * 2,
          borderRadius: r * 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: ultimo ? (cheio ? amarelo : fundo) : cheio ? traco : fundo,
          border: `${Math.max(5, raio / 4)}px solid ${ultimo ? amarelo : traco}`,
        }}
      >
        {cheio && !ultimo ? <Visto cor={fundo} tamanho={r * 1.1} /> : ultimo ? <Presente cor={cheio ? "#0d1b33" : amarelo} tamanho={r * 1.1} /> : null}
      </div>
    );
  });

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: fundo }}>
        <div style={{ position: "absolute", left: margem, top: meio - 5, width: LARGURA - 2 * margem, height: 10, background: traco, opacity: 0.35 }} />
        {n > 1 && <div style={{ position: "absolute", left: margem, top: meio - 5, width: feitoAte - margem, height: 10, background: traco }} />}
        {estacoes}
      </div>
    ),
    {
      width: LARGURA,
      height: ALTURA,
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    },
  );
}
