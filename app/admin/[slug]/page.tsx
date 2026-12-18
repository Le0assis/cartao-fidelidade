// Área de testes de uma loja: links com QR, criar clientes, dar carimbos e entregar presentes.
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buscarLoja, listarClientes, presentesPendentes, urlBase } from "@/lib/db";
import { podeUsarAdmin } from "@/lib/sessao";
import { mostrarCodigo } from "@/lib/util";
import Compartilhar from "../../Compartilhar";
import LinkComQr from "../../LinkComQr";
import { carimboTeste, novoCliente, presenteTeste, removerCliente, removerLoja } from "../acoes";

export const dynamic = "force-dynamic";

export default async function AdminLoja({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ novo?: string; aviso?: string; erro?: string }>;
}) {
  if (!(await podeUsarAdmin())) redirect("/admin");
  const { slug } = await params;
  const { novo, aviso, erro } = await searchParams;
  const loja = await buscarLoja(slug);
  if (!loja) notFound();

  const base = await urlBase();
  const clientes = await listarClientes(loja.id, "todos", "", loja.carimbos_para_premio);
  const presentes = Object.fromEntries(await Promise.all(clientes.map(async (c) => [c.id, c.presentes ? await presentesPendentes(c.id) : []] as const)));

  return (
    <main className="pagina">
      <p>
        <Link href="/admin">← Lojas</Link>
      </p>
      <div className="cartao-fid" style={{ background: loja.cor_fundo, maxWidth: "none" }}>
        <h1 style={{ color: "#fff" }}>{loja.nome}</h1>
        <p>
          {loja.carimbos_para_premio} carimbos = {loja.premio}
        </p>
      </div>

      {base.includes("localhost") && (
        <p className="aviso" style={{ background: "var(--atencao-clara)", color: "var(--atencao)" }}>
          Você está em localhost: os links só abrem neste computador. Pra abrir em outro celular, use o túnel do README (npm run tunel).
        </p>
      )}

      <h2>Links da loja</h2>
      <LinkComQr titulo="Cadastro do cliente (NFC/QR do balcão)" descricao="encostou, ganhou o cartão" url={`${base}/l/${loja.slug}`} />
      <LinkComQr titulo="App do caixa" descricao={`atendente entra com PIN`} url={`${base}/caixa/${loja.slug}`} />
      <LinkComQr titulo="Portal do lojista" descricao="PIN do dono" url={`${base}/portal/${loja.slug}`} />

      <h2>Criar cliente de teste</h2>
      <form action={novoCliente} className="painel pilha">
        <input type="hidden" name="loja_id" value={loja.id} />
        <p className="suave pequeno">Cria o cliente já com cadastro concluído. Pra testar o fluxo real, abra o link de cadastro acima.</p>
        <label className="campo">
          Nome
          <input className="entrada" name="nome" placeholder="Em branco = nome automático" />
        </label>
        <label className="campo">
          Celular (opcional)
          <input className="entrada" name="telefone" type="tel" placeholder="Em branco = número de teste" />
        </label>
        {erro === "telefone" && <p className="aviso aviso-erro">Já existe cliente com esse celular nesta loja.</p>}
        <button className="btn btn-primario">Criar cliente e gerar link</button>
      </form>

      <h2>Clientes ({clientes.length})</h2>
      {aviso && <p className="aviso aviso-erro">{aviso}</p>}
      {clientes.length === 0 && <p className="nota">Nenhum cliente com cadastro ainda.</p>}
      {clientes.map((c) => {
        const url = `${base}/c/${c.codigo}`;
        return (
          <div key={c.id} id={`cliente-${c.codigo}`} className="painel pilha" style={novo === c.codigo ? { borderColor: "var(--marca)" } : undefined}>
            <div className="entre">
              <strong>{c.nome}</strong>
              <span className="pequeno suave">
                {mostrarCodigo(c.codigo)} · {c.carimbos}/{loja.carimbos_para_premio} · {c.visitas} visita(s)
              </span>
            </div>
            {novo === c.codigo && <p className="aviso aviso-ok">Cliente criado! Mande o link do cartão pro outro celular.</p>}
            <a href={url} className="url" target="_blank" rel="noreferrer">
              {url}
            </a>
            <Compartilhar url={url} titulo={`Seu cartão fidelidade ${loja.nome}`} />
            {presentes[c.id]?.map((p) => (
              <form key={p.id} action={presenteTeste} className="presente-item">
                <input type="hidden" name="loja_id" value={loja.id} />
                <input type="hidden" name="presente_id" value={p.id} />
                <span className="cresce">{p.descricao}</span>
                <button className="btn btn-primario">Entregar</button>
              </form>
            ))}
            <div className="linha-acoes">
              <form action={carimboTeste}>
                <input type="hidden" name="codigo" value={c.codigo} />
                <button className="btn btn-secundario">+ carimbo</button>
              </form>
              <form action={removerCliente}>
                <input type="hidden" name="codigo" value={c.codigo} />
                <button className="btn btn-perigo">Apagar</button>
              </form>
            </div>
          </div>
        );
      })}

      <h2>Zona de perigo</h2>
      <form action={removerLoja} className="painel pilha">
        <input type="hidden" name="loja_id" value={loja.id} />
        <p className="suave">Apaga a loja com todos os clientes e carimbos.</p>
        <button className="btn btn-perigo">Apagar loja</button>
      </form>
    </main>
  );
}
