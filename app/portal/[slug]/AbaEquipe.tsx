import { listarAtendentes, Loja } from "@/lib/db";
import Icone from "../../Icone";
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
  const linkCaixa = `${base}/caixa/${loja.slug}`;
  return (
    <div className="col-lateral">
      <div className="pilha">
        {busca.erro && ERROS[busca.erro] && <p className="aviso aviso-erro">{ERROS[busca.erro]}</p>}
        {busca.ok && <p className="aviso aviso-ok">Salvo.</p>}
        {atendentes.length === 0 ? (
          <section className="painel vazio">Nenhum atendente ainda. Adicione o primeiro ao lado.</section>
        ) : (
          <div className="tabela-envolve">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Pessoa</th>
                  <th scope="col">Neste mês</th>
                  <th scope="col">Situação</th>
                  <th scope="col" className="dir">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {atendentes.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div className="linha">
                        <span className={`avatar${a.ativo ? "" : " avatar-off"}`}>{a.nome.slice(0, 1).toUpperCase()}</span>
                        <strong style={{ fontWeight: 600 }}>{a.nome}</strong>
                      </div>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{a.liberacoes_mes === 1 ? "1 liberação" : `${a.liberacoes_mes} liberações`}</td>
                    <td>{a.ativo ? <span className="selo selo-ok">Ativo</span> : <span className="selo selo-neutro">Desativado</span>}</td>
                    <td className="dir">
                      <div className="linha" style={{ justifyContent: "flex-end", gap: 4 }}>
                        <details style={{ position: "relative" }}>
                          <summary className="btn btn-texto" style={{ color: "var(--trilho)", listStyle: "none" }}>
                            Trocar PIN
                          </summary>
                          <form action={alterarAtendente} className="painel linha" style={{ position: "absolute", right: 0, top: 46, zIndex: 5, padding: 12, boxShadow: "var(--sombra)", gap: 8 }}>
                            <input type="hidden" name="slug" value={loja.slug} />
                            <input type="hidden" name="id" value={a.id} />
                            <input type="hidden" name="acao" value="pin" />
                            <input className="entrada" style={{ width: 120 }} name="pin" inputMode="numeric" pattern="\d{4}" maxLength={4} placeholder="Novo PIN" aria-label={`Novo PIN de ${a.nome}`} required />
                            <button className="btn btn-primario">Salvar</button>
                          </form>
                        </details>
                        <form action={alterarAtendente}>
                          <input type="hidden" name="slug" value={loja.slug} />
                          <input type="hidden" name="id" value={a.id} />
                          <input type="hidden" name="acao" value="alternar" />
                          <button className="btn btn-texto">{a.ativo ? "Desativar" : "Reativar"}</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="nota-tracejada">
          <span style={{ color: "var(--trilho)" }}>
            <Icone nome="caixa" />
          </span>
          <span>Cada atendente entra no app do caixa com o próprio PIN:</span>
          <a className="forte" href={linkCaixa} target="_blank" rel="noreferrer">
            {linkCaixa.replace(/^https?:\/\//, "")}
          </a>
        </div>
      </div>

      <div className="pilha" style={{ gap: 24 }}>
        <form action={novoAtendente} className="painel pilha">
          <input type="hidden" name="slug" value={loja.slug} />
          <div className="pilha-p" style={{ gap: 4 }}>
            <h2>Novo atendente</h2>
            <p className="suave pequeno">Ele usa o PIN no celular do caixa.</p>
          </div>
          <label className="campo">
            Nome
            <input className="entrada" name="nome" required maxLength={30} />
          </label>
          <label className="campo">
            PIN de 4 dígitos
            <input className="entrada" name="pin" inputMode="numeric" pattern="\d{4}" maxLength={4} required />
            <span className="ajuda">Não use datas nem 1234.</span>
          </label>
          <button className="btn btn-primario btn-bloco">
            <Icone nome="mais" />
            Adicionar atendente
          </button>
        </form>

        <form action={trocarPinDono} className="painel pilha">
          <input type="hidden" name="slug" value={loja.slug} />
          <div className="pilha-p" style={{ gap: 4 }}>
            <h2>PIN do dono</h2>
            <p className="suave pequeno">É o PIN que abre este portal.</p>
          </div>
          <label className="campo">
            PIN atual
            <input className="entrada" name="atual" type="password" inputMode="numeric" required />
          </label>
          <label className="campo">
            Novo PIN (4 a 8 números)
            <input className="entrada" name="novo" type="password" inputMode="numeric" required />
          </label>
          <button className="btn btn-secundario btn-bloco">Trocar PIN</button>
        </form>
      </div>
    </div>
  );
}
