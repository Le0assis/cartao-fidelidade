// Página de adesão: destino da etiqueta NFC e do QR Code do balcão.
import { randomBytes } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buscarLoja, db } from "@/lib/db";

export const dynamic = "force-dynamic";

function novoCodigo() {
  // 12 caracteres, sem letras que confundem (0/O, 1/I)
  const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(12);
  return Array.from(bytes, (b) => alfabeto[b % alfabeto.length]).join("");
}

async function cadastrar(formData: FormData) {
  "use server";
  const slug = String(formData.get("slug") || "");
  const nome = String(formData.get("nome") || "").trim().slice(0, 60);
  const telefone = String(formData.get("telefone") || "").replace(/\D/g, "");
  const aceitou = formData.get("aceite") === "on";

  const loja = await buscarLoja(slug);
  if (!loja) notFound();

  if (!nome || telefone.length < 10 || telefone.length > 13 || !aceitou) {
    redirect(`/l/${slug}?erro=1`);
  }

  // Se o telefone já tem cartão nesta loja, abre o mesmo cartão.
  const { data: existente } = await db()
    .from("cartoes")
    .select("codigo")
    .eq("loja_id", loja.id)
    .eq("telefone", telefone)
    .maybeSingle();
  if (existente) redirect(`/c/${existente.codigo}`);

  const codigo = novoCodigo();
  const { error } = await db().from("cartoes").insert({
    loja_id: loja.id,
    codigo,
    nome,
    telefone,
    aceitou_termos_em: new Date().toISOString(),
  });
  if (error) throw error;

  redirect(`/c/${codigo}?novo=1`);
}

export default async function Adesao({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ erro?: string }>;
}) {
  const { slug } = await params;
  const { erro } = await searchParams;
  const loja = await buscarLoja(slug);
  if (!loja) notFound();

  return (
    <main>
      <div className="cabecalho-cartao" style={{ background: loja.cor_fundo }}>
        <h1>{loja.nome}</h1>
        <p>
          Junte {loja.carimbos_para_premio} carimbos e ganhe {loja.premio}.
        </p>
      </div>

      <form action={cadastrar} className="caixa">
        <input type="hidden" name="slug" value={loja.slug} />
        <label htmlFor="nome">Seu nome</label>
        <input id="nome" name="nome" type="text" autoComplete="given-name" required maxLength={60} />

        <label htmlFor="telefone">Seu celular (com DDD)</label>
        <input id="telefone" name="telefone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="(11) 91234-5678" />

        <label className="check">
          <input type="checkbox" name="aceite" required />
          <span>
            Aceito que a {loja.nome} guarde meu nome, celular e meus carimbos para o programa de fidelidade.{" "}
            <Link href="/privacidade">Política de privacidade</Link>
          </span>
        </label>

        {erro && <p className="aviso erro">Confira o nome, o celular com DDD e o aceite.</p>}

        <button type="submit">Quero meu cartão</button>
      </form>
    </main>
  );
}
