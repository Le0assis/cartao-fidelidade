import Link from "next/link";

export default function Inicio() {
  return (
    <main className="pagina" style={{ paddingTop: 48 }}>
      <div className="pilha-p">
        <h1>Cartão Fidelidade</h1>
        <p className="suave">Cartão de carimbos no celular e na Google Carteira.</p>
      </div>
      <Link href="/admin" className="btn btn-primario btn-grande">
        Área do administrador
      </Link>
      <div className="painel pilha-p">
        <p className="suave">Cada loja tem os seus endereços:</p>
        <p>
          <code>/l/&lt;loja&gt;</code> · cadastro do cliente (etiqueta NFC e QR do balcão)
        </p>
        <p>
          <code>/caixa/&lt;loja&gt;</code> · app do atendente
        </p>
        <p>
          <code>/portal/&lt;loja&gt;</code> · portal do lojista
        </p>
      </div>
    </main>
  );
}
