// Logins: dono da loja (portal), atendente (caixa) e administrador (área de testes).
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { modoLocal } from "./db";

export type Papel = "dono" | "caixa" | "admin";
type Dados = { papel: Papel; slug: string; atendenteId?: string; expira: number };

const DURACAO_HORAS = 12;

function segredo(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (modoLocal() && !process.env.VERCEL) return "segredo-local-de-teste-nao-usar-em-producao";
  throw new Error("Configure SESSION_SECRET (32+ caracteres).");
}

export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pin, salt, 32).toString("hex")}`;
}

export function conferirPin(pin: string, hashSalvo: string): boolean {
  const [salt, hash] = hashSalvo.split(":");
  if (!salt || !hash) return false;
  const calculado = scryptSync(pin, salt, 32);
  const esperado = Buffer.from(hash, "hex");
  return esperado.length === calculado.length && timingSafeEqual(esperado, calculado);
}

function assinar(conteudo: string) {
  return createHmac("sha256", segredo()).update(conteudo).digest("base64url");
}

const nomeCookie = (papel: Papel, slug: string) => `s_${papel}_${slug}`;

export async function criarSessao(papel: Papel, slug: string, atendenteId?: string) {
  const dados: Dados = { papel, slug, atendenteId, expira: Date.now() + DURACAO_HORAS * 3600e3 };
  const conteudo = Buffer.from(JSON.stringify(dados)).toString("base64url");
  (await cookies()).set(nomeCookie(papel, slug), `${conteudo}.${assinar(conteudo)}`, {
    httpOnly: true,
    secure: Boolean(process.env.VERCEL),
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_HORAS * 3600,
  });
}

export async function lerSessao(papel: Papel, slug: string): Promise<Dados | null> {
  const valor = (await cookies()).get(nomeCookie(papel, slug))?.value;
  if (!valor) return null;
  const [conteudo, assinatura] = valor.split(".");
  if (!conteudo || !assinatura) return null;
  const esperada = assinar(conteudo);
  if (esperada.length !== assinatura.length || !timingSafeEqual(Buffer.from(esperada), Buffer.from(assinatura))) return null;
  try {
    const d = JSON.parse(Buffer.from(conteudo, "base64url").toString()) as Dados;
    return d.papel === papel && d.slug === slug && d.expira > Date.now() ? d : null;
  } catch {
    return null;
  }
}

export async function encerrarSessao(papel: Papel, slug: string) {
  (await cookies()).delete(nomeCookie(papel, slug));
}

// Área de testes (/admin): livre no modo local; fora dele exige ADMIN_PIN.
export function adminBloqueado() {
  return !process.env.ADMIN_PIN && !modoLocal();
}

export function conferirPinAdmin(pin: string) {
  const certo = process.env.ADMIN_PIN || "";
  return certo.length > 0 && pin.length === certo.length && timingSafeEqual(Buffer.from(pin), Buffer.from(certo));
}

export async function podeUsarAdmin() {
  if (adminBloqueado()) return false;
  if (!process.env.ADMIN_PIN) return true;
  return Boolean(await lerSessao("admin", "geral"));
}
