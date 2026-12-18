// O cartão como aparece na carteira: logo, nome do programa, cartela e QR.
import QRCode from "qrcode";
import type { Loja } from "@/lib/db";
import { mostrarCodigo } from "@/lib/util";

export default async function CartaoVisual({
  loja,
  codigo,
  nome,
  carimbos,
  comQr = true,
  extra,
}: {
  loja: Pick<Loja, "slug" | "nome" | "nome_programa" | "cor_fundo" | "carimbos_para_premio" | "logo_tipo">;
  codigo: string;
  nome?: string | null;
  carimbos: number;
  comQr?: boolean;
  extra?: string;
}) {
  const meta = loja.carimbos_para_premio;
  const qr = comQr ? await QRCode.toString(codigo, { type: "svg", margin: 0, errorCorrectionLevel: "M" }) : "";
  const logo = loja.logo_tipo ? `/api/logo/${loja.slug}` : "/logo-padrao.png";
  return (
    <div className="cartao-fid" style={{ background: loja.cor_fundo, margin: "0 auto" }}>
      <div className="topo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src={logo} alt="" />
        <strong>{loja.nome}</strong>
      </div>
      <div className="programa">{loja.nome_programa}</div>
      <div className="cartela" aria-label={`${Math.min(carimbos, meta)} de ${meta} carimbos`}>
        {Array.from({ length: meta }, (_, i) => (
          <span key={i} className={`carimbo ${i < carimbos ? "cheio" : ""}`} />
        ))}
      </div>
      <div className="rodape">
        <span>{nome || "Seu cartão"}</span>
        <span>
          {Math.min(carimbos, meta)}/{meta}
          {extra ? ` · ${extra}` : ""}
        </span>
      </div>
      {comQr && (
        <>
          <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
          <div className="codigo">{mostrarCodigo(codigo)}</div>
        </>
      )}
    </div>
  );
}
