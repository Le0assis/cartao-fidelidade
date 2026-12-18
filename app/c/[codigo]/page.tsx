// Cartão do cliente na web. Funciona em qualquer celular (inclusive iPhone)
// e tem o botão de salvar na Google Wallet quando ela está configurada.
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { buscarCartao, buscarLojaPorId } from "@/lib/db";
import { walletAtiva } from "@/lib/googleWallet";

export const dynamic = "force-dynamic";

export default async function CartaoWeb({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ novo?: string }>;
}) {
  const { codigo } = await params;
  const { novo } = await searchParams;
  const cartao = await buscarCartao(codigo);
  if (!cartao) notFound();
  const loja = await buscarLojaPorId(cartao.loja_id);
  if (!loja) notFound();

  const qr = await QRCode.toString(cartao.codigo, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const meta = loja.carimbos_para_premio;
  const preenchidos = Math.min(cartao.carimbos, meta);
  const pronto = cartao.carimbos >= meta;

  return (
    <main>
      {novo && <p className="aviso ok">Pronto, {cartao.nome}! Seu cartão foi criado.</p>}

      <div className="cabecalho-cartao" style={{ background: loja.cor_fundo, marginTop: 12 }}>
        <h1>{loja.nome}</h1>
        <p>{cartao.nome}</p>
      </div>

      <div className="caixa">
        <p>
          <strong>
            {preenchidos} de {meta} carimbos
          </strong>
        </p>
        <div className="carimbos">
          {Array.from({ length: meta }, (_, i) => (
            <div key={i} className={`carimbo ${i < preenchidos ? "cheio" : ""}`} style={i < preenchidos ? { background: loja.cor_fundo } : undefined}>
              {i < preenchidos ? "★" : ""}
            </div>
          ))}
        </div>
        {pronto ? (
          <p className="aviso ok">Prêmio liberado: {loja.premio}. Mostre este QR no caixa.</p>
        ) : (
          <p className="suave">Ao completar, você ganha: {loja.premio}.</p>
        )}

        <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="suave" style={{ textAlign: "center" }}>
          Mostre este código no caixa a cada compra · {cartao.codigo}
        </p>
      </div>

      {walletAtiva() && (
        <a className="botao" style={{ background: "#000" }} href={`/api/wallet/google/${cartao.codigo}`}>
          Salvar na Google Wallet
        </a>
      )}

      <div className="caixa">
        <p className="suave">
          <strong>No iPhone:</strong> toque em Compartilhar e depois em &quot;Adicionar à Tela de Início&quot; pra ter o cartão sempre à mão.
        </p>
      </div>
    </main>
  );
}
