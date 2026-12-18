// Área de testes: criar lojas e clientes sem mexer no banco.
import Link from "next/link";
import { listarLojas, modoLocal } from "@/lib/db";
import { adminBloqueado, podeUsarAdmin } from "@/lib/sessao";
import { entrarAdmin, novaLoja, rodarRotina } from "./acoes";

export const dynamic = "force-dynamic";

export default async function Admin({ searchParams }: { searchParams: Promise<{ erro?: string; aviso?: string }> }) {
  const { erro, aviso } = await searchParams;

  if (adminBloqueado()) {
    return (
      <main className="pagina">
        <h1>Área de testes</h1>
        <p className="aviso aviso-erro">Configure a variável ADMIN_PIN para usar esta área fora do computador.</p>
      </main>
    );
  }

  if (!(await podeUsarAdmin())) {
    return (
      <main className="pagina">
        <h1>Área de testes</h1>
        <form action={entrarAdmin} className="painel pilha">
          <label className="campo">
            PIN de administrador
            <input className="entrada" name="pin" type="password" inputMode="numeric" required />
          </label>
          {erro && <p className="aviso aviso-erro">PIN incorreto.</p>}
          <button className="btn btn-primario">Entrar</button>
        </form>
      </main>
    );
  }

  const lojas = await listarLojas();

  return (
    <main className="pagina">
      <div>
        <h1>Área de testes</h1>
        <p className="suave">
          {modoLocal() ? "Banco local no seu computador (pasta .dados-local)." : "Banco no Supabase."} Crie uma loja, depois clientes, e mande os links pra outro celular.
        </p>
      </div>
      {aviso && <p className="aviso aviso-ok">{aviso}</p>}

      <h2>Lojas</h2>
      {lojas.length === 0 && <p className="nota">Nenhuma loja ainda. Crie a primeira abaixo.</p>}
      {lojas.map((l) => (
        <Link key={l.id} href={`/admin/${l.slug}`} className="painel linha" style={{ textDecoration: "none", color: "inherit", padding: 16 }}>
          <span className="avatar" style={{ background: l.cor_fundo, color: "#fff" }}>
            {l.nome.slice(0, 1)}
          </span>
          <span className="cresce">
            <strong>{l.nome}</strong>
            <span className="pequeno suave" style={{ display: "block" }}>
              {l.clientes} cliente(s) · {l.carimbos_para_premio} carimbos = {l.premio}
            </span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      ))}

      <h2>Nova loja de teste</h2>
      <form action={novaLoja} className="painel pilha">
        <label className="campo">
          Nome da loja
          <input className="entrada" name="nome" placeholder="Sorveteria do Zé" />
        </label>
        <label className="campo">
          Prêmio
          <input className="entrada" name="premio" placeholder="1 sorvete de 2 bolas" />
        </label>
        <div className="grade-campos" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <label className="campo">
            Carimbos pro prêmio
            <input className="entrada" name="meta" type="number" min={2} max={20} defaultValue={10} />
          </label>
          <label className="campo">
            Cor
            <input className="entrada" name="cor" type="color" defaultValue="#e11d48" style={{ padding: 4 }} />
          </label>
          <label className="campo">
            PIN do dono (portal)
            <input className="entrada" name="pin_dono" inputMode="numeric" defaultValue="1234" />
          </label>
          <label className="campo">
            1º atendente
            <input className="entrada" name="atendente" defaultValue="Caixa" />
          </label>
          <label className="campo">
            PIN do atendente
            <input className="entrada" name="pin_caixa" inputMode="numeric" maxLength={4} defaultValue="1234" />
          </label>
        </div>
        <p className="nota">Os limites antifraude começam ligados (2 carimbos por dia, 5 minutos entre carimbos). Pra testar à vontade no caixa, ajuste no portal em Cartão → Alerta de fraude.</p>
        <button className="btn btn-primario">Criar loja</button>
      </form>

      <form action={rodarRotina} className="painel pilha">
        <input type="hidden" name="volta" value="/admin" />
        <h2>Rotina diária</h2>
        <p className="suave pequeno">No ar, roda sozinha todo dia às 10h: presente de aniversário, aviso pra quem sumiu e limpeza dos cartões sem cadastro. Aqui dá pra rodar na hora.</p>
        <button className="btn btn-secundario">Rodar agora</button>
      </form>
    </main>
  );
}
