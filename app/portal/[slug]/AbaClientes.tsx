import Link from "next/link";
import { listarClientes, Loja } from "@/lib/db";
import { quando, reais, telefoneMascarado } from "@/lib/util";
import type { Busca } from "./tipos";

const FILTROS = [
  ["presente", "Com voucher"],
  ["quase", "Quase lá"],
  ["todos", "Todos"],
] as const;

export default async function AbaClientes({ loja, busca }: { loja: Loja; busca: Busca }) {
  const filtro = FILTROS.some(([f]) => f === busca.filtro) ? busca.filtro! : "todos";
  const termo = (busca.busca || "").trim().slice(0, 40);
  const clientes = await listarClientes(loja.id, filtro, termo, loja.carimbos_para_premio);
  const meta = loja.carimbos_para_premio;

  return (
    <section className="painel pilha">
      <div className="entre" style={{ flexWrap: "wrap" }}>
        <div className="pilulas">
          {FILTROS.map(([f, rotulo]) => (
            <Link key={f} className={`pilula ${filtro === f ? "ativa" : ""}`} href={`/portal/${loja.slug}?aba=clientes&filtro=${f}`}>
              {rotulo}
            </Link>
          ))}
        </div>
        <form className="linha" action={`/portal/${loja.slug}`}>
          <input type="hidden" name="aba" value="clientes" />
          <input type="hidden" name="filtro" value={filtro} />
          <input className="entrada" name="busca" defaultValue={termo} placeholder="Nome, celular ou código" aria-label="Buscar cliente" />
          <button className="btn btn-secundario">Buscar</button>
        </form>
      </div>

      {clientes.length === 0 ? (
        <p className="vazio">Nenhum cliente aqui ainda.</p>
      ) : (
        <div className="tabela-envolve">
          <table className="tabela">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Carimbos</th>
                <th>Vouchers</th>
                <th>Visitas</th>
                <th>Gasto total</th>
                <th>Última visita</th>
              </tr>
            </thead>
            <tbody>
              {clientes.map((c) => (
                <tr key={c.id}>
                  <td>
                    <strong>{c.nome}</strong>
                    <div className="pequeno suave">{telefoneMascarado(c.telefone)}</div>
                  </td>
                  <td>
                    <div className="linha" style={{ gap: 8 }}>
                      <div className="barra-prog" style={{ width: 70 }}>
                        <span style={{ width: `${Math.min(100, (c.carimbos / meta) * 100)}%` }} />
                      </div>
                      <span className="pequeno">
                        {c.carimbos}/{meta}
                      </span>
                    </div>
                  </td>
                  <td>{c.presentes > 0 ? <span className="selo selo-ok">{c.presentes} para retirar</span> : <span className="suave pequeno">nenhum</span>}</td>
                  <td>{c.visitas}</td>
                  <td>{reais(c.gasto_centavos)}</td>
                  <td className="pequeno">{quando(c.ultimo_carimbo_em)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mini suave">Mostrando até 300 clientes, os que vieram por último primeiro.</p>
    </section>
  );
}
