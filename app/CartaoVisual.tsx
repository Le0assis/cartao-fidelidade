// O cartão do cliente: cor da loja, carimbos como estações de uma linha,
// o prêmio como última parada (placa amarela) e o QR que o caixa lê.
import QRCode from "qrcode";
import type { Loja } from "@/lib/db";
import { corDoTexto, mostrarCodigo } from "@/lib/util";
import Icone from "./Icone";

export default async function CartaoVisual({
  loja,
  codigo,
  nome,
  carimbos,
  comQr = true,
  extra,
}: {
  loja: Pick<Loja, "slug" | "nome" | "nome_programa" | "cor_fundo" | "carimbos_para_premio" | "logo_tipo" | "premio">;
  codigo: string;
  nome?: string | null;
  carimbos: number;
  comQr?: boolean;
  extra?: string;
}) {
  const meta = loja.carimbos_para_premio;
  const n = Math.max(0, Math.min(carimbos, meta));
  const falta = meta - n;
  const qr = comQr ? await QRCode.toString(codigo, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0d1b33", light: "#ffffff" } }) : "";
  const tinta = corDoTexto(loja.cor_fundo);
  const numeros = meta <= 12;
  const meia = `${50 / meta}%`;

  return (
    <article
      className="cartao-fid"
      style={{ background: loja.cor_fundo, color: tinta, ["--cf-fundo" as string]: loja.cor_fundo, ["--meia" as string]: meia }}
      aria-label={`Cartão ${loja.nome_programa}`}
    >
      <div className="cf-topo">
        <span className="cf-loja">
          {loja.logo_tipo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/logo/${loja.slug}`} alt="" />
          )}
          <span>{loja.nome}</span>
        </span>
        {nome && <span className="cf-nome">{nome}</span>}
      </div>
      <div className="cf-corpo">
        <div className="cf-linha" role="img" aria-label={`${n} de ${meta} carimbos`}>
          <span className="cf-trilho" />
          {n > 1 && <span className="cf-feito" style={{ width: `${((n - 1) / meta) * 100}%` }} />}
          {Array.from({ length: meta }, (_, i) => {
            const classe = ["cf-estacao", i < n ? "on" : "", i === n ? "prox" : "", i === meta - 1 ? "fim" : ""].join(" ");
            return (
              <div key={i} className={classe}>
                <i />
                {numeros && <span>{i + 1}</span>}
              </div>
            );
          })}
        </div>
        <div className="cf-placa">
          <Icone nome="presente" />
          <span>
            <small>{falta > 0 ? `Próxima parada: estação ${meta}` : "Fim da linha: prêmio liberado"}</small>
            <strong>{loja.premio}</strong>
          </span>
          {falta > 0 && <span className="falta" aria-label={`faltam ${falta}`}>−{falta}</span>}
        </div>
        {extra && <span className="pequeno" style={{ opacity: 0.92 }}>{extra}</span>}
      </div>
      {comQr && (
        <div className="cf-qr">
          <span dangerouslySetInnerHTML={{ __html: qr }} />
          <span>
            <small>Mostre no caixa</small>
            <span className="cf-codigo">{mostrarCodigo(codigo)}</span>
          </span>
        </div>
      )}
    </article>
  );
}
