// Concluir cadastro: nome, celular, CPF (se a loja pedir) e aniversário (opcional).
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { acharCartaoExistente, buscarCartao, buscarLojaPorId, completarCadastro, substituirCartao } from "@/lib/db";
import { atualizarCartaoNaCarteira } from "@/lib/googleWallet";
import { cpfValido, hashCpf, nomeCookieCartao, telefoneValido, texto } from "@/lib/util";

export const dynamic = "force-dynamic";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

async function concluir(formData: FormData) {
  "use server";
  const codigo = texto(formData.get("codigo"), 6);
  const cartao = await buscarCartao(codigo);
  if (!cartao) notFound();
  const loja = await buscarLojaPorId(cartao.loja_id);
  if (!loja) notFound();
  if (cartao.cadastro_completo) redirect(`/c/${codigo}`);
  const cfg = loja.config.privacidade;

  const nome = texto(formData.get("nome"), 60);
  const telefone = String(formData.get("telefone") || "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  const cpf = String(formData.get("cpf") || "").replace(/\D/g, "");
  const dia = Number(formData.get("dia")) || null;
  const mes = Number(formData.get("mes")) || null;
  const aceitou = formData.get("aceite") === "on";

  const erro = (e: string) => redirect(`/c/${codigo}/cadastro?erro=${e}`);
  if (nome.length < 2) erro("nome");
  if (!telefoneValido(telefone)) erro("telefone");
  if (cfg.pedirCpf && !cpfValido(cpf)) erro("cpf");
  if (!aceitou) erro("aceite");
  const temAniversario = cfg.pedirAniversario && dia && mes && dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12;
  const cpfHash = cfg.pedirCpf ? hashCpf(cpf) : null;

  // Um cartão por pessoa: se o celular ou o CPF já têm cartão nesta loja, reabre aquele.
  const existente = await acharCartaoExistente(loja.id, telefone, cpfHash, cartao.id);
  if (existente) {
    await substituirCartao(cartao.id, existente.id);
    (await cookies()).set(nomeCookieCartao(loja.slug), existente.codigo, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 400 });
    redirect(`/c/${existente.codigo}?reaberto=1`);
  }

  let pronto;
  try {
    pronto = await completarCadastro(cartao.id, {
      nome,
      telefone,
      cpfHash,
      dia: temAniversario ? dia : null,
      mes: temAniversario ? mes : null,
    });
  } catch (e) {
    console.error(e);
    erro("duplicado");
  }
  await atualizarCartaoNaCarteira(pronto ?? null, loja);
  redirect(`/c/${codigo}?ok=1`);
}

const ERROS: Record<string, string> = {
  nome: "Escreva seu nome.",
  telefone: "Confira o celular com DDD (ex: 11 91234-5678).",
  cpf: "Esse CPF não parece válido. Confira os números.",
  aceite: "Pra participar, marque que aceita os termos.",
  duplicado: "Esse celular ou CPF já tem cartão aqui. Tente de novo.",
};

export default async function Cadastro({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ erro?: string }>;
}) {
  const { codigo } = await params;
  const { erro } = await searchParams;
  const cartao = await buscarCartao(codigo.toUpperCase());
  if (!cartao) notFound();
  if (cartao.cadastro_completo || cartao.substituido_por) redirect(`/c/${cartao.codigo}`);
  const loja = await buscarLojaPorId(cartao.loja_id);
  if (!loja) notFound();
  const cfg = loja.config;
  const bv = cfg.boasvindas;
  const chamada = !bv.ativo
    ? "Leva 30 segundos."
    : bv.tipo === "carimbo"
      ? `Leva 30 segundos. Sua primeira compra vai valer ${1 + bv.carimbos} carimbos.`
      : `Leva 30 segundos. Na primeira compra você ganha ${bv.presente.toLowerCase()}.`;

  return (
    <main className="pagina">
      <div className="linha">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo-loja" src={loja.logo_tipo ? `/api/logo/${loja.slug}` : "/logo-padrao.png"} alt="" />
        <strong>{loja.nome}</strong>
      </div>
      <div>
        <h1>Falta pouco!</h1>
        <p className="suave">{chamada}</p>
      </div>

      <form action={concluir} className="pilha">
        <input type="hidden" name="codigo" value={cartao.codigo} />
        <label className="campo">
          Seu nome
          <input className="entrada" name="nome" autoComplete="given-name" required maxLength={60} />
        </label>
        <label className="campo">
          Celular com DDD
          <input className="entrada" name="telefone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="(11) 91234-5678" />
        </label>
        {cfg.privacidade.pedirCpf && (
          <label className="campo">
            CPF
            <input className="entrada" name="cpf" inputMode="numeric" required placeholder="000.000.000-00" maxLength={14} />
            <span className="ajuda">Só pra garantir um cartão por pessoa. A loja não vê seu CPF.</span>
          </label>
        )}
        {cfg.privacidade.pedirAniversario && (
          <div className="campo">
            Aniversário (opcional)
            <div className="grade-campos" style={{ gridTemplateColumns: "1fr 2fr", gap: 10 }}>
              <select className="entrada" name="dia" defaultValue="" aria-label="Dia">
                <option value="">Dia</option>
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
              <select className="entrada" name="mes" defaultValue="" aria-label="Mês">
                <option value="">Mês</option>
                {MESES.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <span className="ajuda">No seu aniversário tem presente. Não pedimos o ano.</span>
          </div>
        )}
        <label className="check">
          <input type="checkbox" name="aceite" required />
          <span>
            Aceito que a {loja.nome} guarde meus dados pro programa de fidelidade.{" "}
            <Link href={`/privacidade?loja=${loja.slug}`}>Privacidade</Link>
          </span>
        </label>
        {erro && ERROS[erro] && <p className="aviso aviso-erro">{ERROS[erro]}</p>}
        <button type="submit" className="btn btn-primario btn-grande btn-bloco">
          Concluir
        </button>
      </form>
    </main>
  );
}
