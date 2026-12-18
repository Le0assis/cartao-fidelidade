// Um link com QR Code e botões de compartilhar. Abra o QR com a câmera de outro celular.
import QRCode from "qrcode";
import Compartilhar from "./Compartilhar";

export default async function LinkComQr({
  titulo,
  descricao,
  url,
  aberto = false,
}: {
  titulo: string;
  descricao?: string;
  url: string;
  aberto?: boolean;
}) {
  const qr = await QRCode.toString(url, { type: "svg", margin: 1 });
  return (
    <details className="painel" open={aberto}>
      <summary>
        <strong>{titulo}</strong>
        {descricao && <span className="suave"> · {descricao}</span>}
      </summary>
      <div className="qr-caixa" style={{ marginTop: 12 }} dangerouslySetInnerHTML={{ __html: qr }} />
      <a href={url} className="url" target="_blank" rel="noreferrer">
        {url}
      </a>
      <Compartilhar url={url} titulo={titulo} />
    </details>
  );
}
