// Login simples por PIN para o atendente e para o painel da loja.
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export type Papel = "atendente" | "painel";

const DURACAO_HORAS = 12;

function segredo(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("Configure SESSION_SECRET (32+ caracteres).");
  return s;
}

export function conferirPin(pin: string, hashSalvo: string): boolean {
  const [salt, hash] = hashSalvo.split(":");
  if (!salt || !hash) return false;
  const calculado = scryptSync(pin, salt, 32);
  const esperado = Buffer.from(hash, "hex");
  return esperado.length === calculado.length && timingSafeEqual(esperado, calculado);
}

function assinar(conteudo: string): string {
  return createHmac("sha256", segredo()).update(conteudo).digest("base64url");
}

function nomeCookie(papel: Papel, slug: string) {
  return `sessao_${papel}_${slug}`;
}

export async function criarSessao(papel: Papel, slug: string) {
  const expira = Date.now() + DURACAO_HORAS * 3600 * 1000;
  const conteudo = Buffer.from(JSON.stringify({ papel, slug, expira })).toString("base64url");
  const valor = `${conteudo}.${assinar(conteudo)}`;
  (await cookies()).set(nomeCookie(papel, slug), valor, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_HORAS * 3600,
  });
}

export async function temSessao(papel: Papel, slug: string): Promise<boolean> {
  const valor = (await cookies()).get(nomeCookie(papel, slug))?.value;
  if (!valor) return false;
  const [conteudo, assinatura] = valor.split(".");
  if (!conteudo || !assinatura) return false;
  const esperada = assinar(conteudo);
  if (esperada.length !== assinatura.length || !timingSafeEqual(Buffer.from(esperada), Buffer.from(assinatura))) {
    return false;
  }
  try {
    const dados = JSON.parse(Buffer.from(conteudo, "base64url").toString());
    return dados.papel === papel && dados.slug === slug && dados.expira > Date.now();
  } catch {
    return false;
  }
}

export async function encerrarSessao(papel: Papel, slug: string) {
  (await cookies()).delete(nomeCookie(papel, slug));
}
