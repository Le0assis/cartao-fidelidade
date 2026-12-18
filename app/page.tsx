export default function Inicio() {
  return (
    <main>
      <h1>Cartão Fidelidade</h1>
      <p className="suave">Piloto. Cada loja tem os seus endereços:</p>
      <div className="caixa">
        <p><strong>/l/&lt;loja&gt;</strong>: cadastro do cliente (link da etiqueta NFC e do QR do balcão)</p>
        <p><strong>/atendente/&lt;loja&gt;</strong>: tela do atendente pra dar carimbo</p>
        <p><strong>/painel/&lt;loja&gt;</strong>: números da loja</p>
      </div>
    </main>
  );
}
