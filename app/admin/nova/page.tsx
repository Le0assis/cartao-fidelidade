import { redirect } from "next/navigation";
import { podeUsarAdmin } from "@/lib/sessao";
import { novaLoja } from "../acoes";
import Topo from "../Topo";

export const dynamic = "force-dynamic";

export default async function NovaLoja() {
  if (!(await podeUsarAdmin())) redirect("/admin");
  return (
    <div className="portal">
      <Topo atual="nova" />
      <main className="conteudo" style={{ maxWidth: 820 }}>
        <div className="titulo-pagina">
          <div>
            <h1>Nova loja</h1>
            <p>Os limites antifraude começam ligados (2 carimbos por dia, 5 minutos entre carimbos). Dá pra mudar no portal da loja.</p>
          </div>
        </div>
        <form action={novaLoja} className="painel pilha">
          <div className="grade-campos">
            <label className="campo">
              Nome da loja
              <input className="entrada" name="nome" placeholder="Sorveteria do Zé" required />
            </label>
            <label className="campo">
              <span>
                Responsável <span className="opcional">(opcional)</span>
              </span>
              <input className="entrada" name="responsavel" placeholder="Zé" />
            </label>
          </div>
          <div className="grade-campos">
            <label className="campo">
              Prêmio
              <input className="entrada" name="premio" placeholder="1 sorvete de 2 bolas" />
            </label>
            <label className="campo">
              Carimbos pro prêmio
              <input className="entrada" name="meta" type="number" min={2} max={20} defaultValue={10} />
            </label>
            <label className="campo">
              Cor do cartão
              <input className="entrada" name="cor" type="color" defaultValue="#c8264f" />
            </label>
          </div>
          <div className="grade-campos">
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
          <div className="grade-campos">
            <label className="campo">
              <span>
                Mensalidade <span className="opcional">(opcional)</span>
              </span>
              <input className="entrada" name="mensalidade" inputMode="decimal" placeholder="R$ 0,00" />
            </label>
            <label className="campo">
              Dia do vencimento
              <input className="entrada" name="dia" type="number" min={1} max={28} defaultValue={10} />
            </label>
          </div>
          <div className="rodape-form">
            <button className="btn btn-primario">Criar loja</button>
          </div>
        </form>
      </main>
    </div>
  );
}
