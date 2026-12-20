import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <main className="pagina" style={{ paddingTop: 48 }}>
      <h1>Não encontrado</h1>
      <p className="suave">Esse endereço não leva a nenhum cartão ou loja. Confira o link ou leia o QR de novo.</p>
      <Link className="btn btn-secundario" href="/">
        Ir pro início
      </Link>
    </main>
  );
}
