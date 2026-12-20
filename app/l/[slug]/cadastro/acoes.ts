"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { buscarLoja } from "@/lib/db";
import { atualizarCartaoNaCarteira } from "@/lib/googleWallet";
import { cadastrarCliente, codigoDoErro, ErroRegra, MENSAGENS_ERRO } from "@/lib/regras";
import { nomeCookieCartao, texto } from "@/lib/util";

export type EstadoCadastro = { erro: string; valores: Record<string, string>; vez: number } | null;

// Cadastro feito pelo próprio cliente, no celular dele (NFC ou QR do balcão).
export async function cadastrar(anterior: EstadoCadastro, formData: FormData): Promise<EstadoCadastro> {
  const slug = texto(formData.get("slug"), 40);
  const loja = await buscarLoja(slug);
  if (!loja) redirect("/nao-encontrado");
  const valores = {
    nome: texto(formData.get("nome"), 60),
    telefone: texto(formData.get("telefone"), 20),
    dia: texto(formData.get("dia"), 2),
    mes: texto(formData.get("mes"), 2),
  };
  let codigo: string;
  let reaberto: boolean;
  try {
    const r = await cadastrarCliente(
      loja,
      {
        nome: valores.nome,
        telefone: valores.telefone,
        cpf: texto(formData.get("cpf"), 20),
        dia: Number(valores.dia) || null,
        mes: Number(valores.mes) || null,
        aceitou: formData.get("aceite") === "on",
        ref: texto(formData.get("ref"), 12) || null,
      },
      "nfc",
    );
    codigo = r.cartao.codigo;
    reaberto = r.reaberto;
    if (!reaberto) await atualizarCartaoNaCarteira(r.cartao, loja);
  } catch (e) {
    const c = e instanceof ErroRegra ? e.message : codigoDoErro(e);
    if (!c) console.error(e);
    return { erro: c && MENSAGENS_ERRO[c] ? MENSAGENS_ERRO[c] : "Não deu certo. Tente de novo.", valores, vez: (anterior?.vez ?? 0) + 1 };
  }
  // Este celular passa a lembrar do cartão: encostar no NFC de novo abre direto o cartão
  (await cookies()).set(nomeCookieCartao(loja.slug), codigo, {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.VERCEL),
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  if (formData.get("destino") === "carteira") redirect(`/api/wallet/google/${codigo}`);
  redirect(`/c/${codigo}?${reaberto ? "reaberto=1" : "ok=1"}`);
}
