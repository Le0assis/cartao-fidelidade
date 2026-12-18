import Link from "next/link";

export default function Inicio() {
  return (
    <main className="pagina">
      <h1>Cartão Fidelidade</h1>
      <p className="suave">Cartão de carimbos na carteira do celular.</p>
      <Link href="/admin" className="btn btn-primario btn-grande">
        Abrir área de testes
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
        <p className="pequeno suave">Com BASE_DOMAIN configurado: loja.suamarca.com.br, /caixa e /entrar.</p>
      </div>
    </main>
  );
}
