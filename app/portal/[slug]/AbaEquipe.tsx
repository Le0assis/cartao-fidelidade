import { listarAtendentes, Loja } from "@/lib/db";
import { alterarAtendente, novoAtendente, trocarPinDono } from "./acoes";
import type { Busca } from "./tipos";

const ERROS: Record<string, string> = {
  atendente: "Informe o nome e um PIN de 4 números.",
  pin4: "O PIN do atendente tem 4 números.",
  pinatual: "O PIN atual do dono está errado.",
  pinnovo: "O novo PIN do dono precisa ter de 4 a 8 números.",
};

export default async function AbaEquipe({ loja, busca, base }: { loja: Loja; busca: Busca; base: string }) {
  const atendentes = await listarAtendentes(loja.id);
  return (
    <div className="duas-col">
      <section className="painel pilha">
        <div>
          <h2>Atendentes</h2>
          <p className="suave pequeno">
            Cada um entra no app do caixa com o próprio PIN:{" "}
            <a href={`${base}/caixa/${loja.slug}`} target="_blank" rel="noreferrer">
              {base.replace(/^https?:\/\//, "")}/caixa/{loja.slug}
            </a>
          </p>
        </div>
        {busca.erro && ERROS[busca.erro] && <p className="aviso aviso-erro">{ERROS[busca.erro]}</p>}
        {busca.ok && <p className="aviso aviso-ok">Salvo.</p>}
        {atendentes.length === 0 ? (
          <p className="vazio">Nenhum atendente ainda.</p>
        ) : (
          <div className="lista">
            {atendentes.map((a) => (
              <div key={a.id} className="pilha-p">
                <div className="linha">
                  <div className="avatar">{a.nome.slice(0, 1).toUpperCase()}</div>
                  <div className="cresce">
                    <strong>{a.nome}</strong>
                    <div className="pequeno suave">
                      {a.ativo ? `${a.liberacoes_mes} liberações este mês` : "Desativado"}
                    </div>
                  </div>
                  <form action={alterarAtendente}>
                    <input type="hidden" name="slug" value={loja.slug} />
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="acao" value="alternar" />
                    <button className="btn btn-fantasma">{a.ativo ? "Desativar" : "Reativar"}</button>
                  </form>
                </div>
                <details>
                  <summary className="pequeno" style={{ cursor: "pointer", color: "var(--marca)" }}>
                    Trocar PIN
                  </summary>
                  <form action={alterarAtendente} className="linha" style={{ marginTop: 8 }}>
                    <input type="hidden" name="slug" value={loja.slug} />
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="acao" value="pin" />
                    <input className="entrada" name="pin" inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="Novo PIN" required />
                    <button className="btn btn-secundario">Salvar</button>
                  </form>
                </details>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="pilha">
        <form action={novoAtendente} className="painel pilha">
          <input type="hidden" name="slug" value={loja.slug} />
          <h2>Novo atendente</h2>
          <label className="campo">
            Nome
            <input className="entrada" name="nome" required maxLength={30} />
          </label>
          <label className="campo">
            PIN de 4 dígitos
            <input className="entrada" name="pin" inputMode="numeric" pattern="\d{4}" maxLength={4} required />
          </label>
          <button className="btn btn-primario">Adicionar atendente</button>
        </form>

        <form action={trocarPinDono} className="painel pilha">
          <input type="hidden" name="slug" value={loja.slug} />
          <h2>PIN do dono</h2>
          <p className="suave pequeno">É o PIN que abre este portal.</p>
          <label className="campo">
            PIN atual
            <input className="entrada" name="atual" type="password" inputMode="numeric" required />
          </label>
          <label className="campo">
            Novo PIN (4 a 8 números)
            <input className="entrada" name="novo" type="password" inputMode="numeric" required />
          </label>
          <button className="btn btn-secundario">Trocar PIN</button>
        </form>
      </div>
    </div>
  );
}
