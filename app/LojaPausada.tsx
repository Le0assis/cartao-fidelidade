// Mostrado ao cliente quando a loja está bloqueada no admin.
export default function LojaPausada({ nome }: { nome: string }) {
  return (
    <main className="pagina" style={{ minHeight: "80dvh", justifyContent: "center" }}>
      <h1 style={{ fontSize: 28 }}>Programa pausado</h1>
      <p className="suave">O cartão fidelidade da {nome} está pausado no momento. Seus carimbos continuam guardados. Fale com a loja pra saber mais.</p>
    </main>
  );
}
