// Pequenas funções de formatação e validação.
import { createHash, randomInt } from "node:crypto";

// Sem 0, O, 1 e I pra ninguém confundir ao digitar
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function novoCodigo() {
  let c = "";
  for (let i = 0; i < 6; i++) c += LETRAS[randomInt(LETRAS.length)];
  return c;
}

// Aceita "k7p-2mx", "K7P2MX" ou o link do cartão inteiro
export function limparCodigo(texto: string) {
  const t = texto.trim();
  const doLink = t.match(/\/c\/([A-Za-z0-9-]+)/);
  return (doLink ? doLink[1] : t).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export function mostrarCodigo(codigo: string) {
  return codigo.length === 6 ? `${codigo.slice(0, 3)}-${codigo.slice(3)}` : codigo;
}

export function reais(centavos: number | null | undefined) {
  return ((centavos ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// "28,50" / "28.50" / "28" -> 2850
export function lerReais(texto: string | null | undefined): number | null {
  if (!texto) return null;
  const limpo = String(texto).replace(/[^\d,.]/g, "");
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const n = Math.round(Number(normal) * 100);
  return Number.isFinite(n) && n >= 0 && n < 10_000_000 ? n : null;
}

export function telefoneMascarado(t: string | null) {
  if (!t) return "";
  const d = t.replace(/\D/g, "");
  return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 3)}•••-${d.slice(-4)}` : t;
}

export function telefoneValido(d: string) {
  return /^\d{10,11}$/.test(d) && !d.startsWith("0");
}

export function cpfValido(cpf: string) {
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10]);
}

// O CPF nunca é guardado: só um resumo (hash) pra garantir 1 cartão por pessoa.
export function hashCpf(cpf: string) {
  const sal = process.env.CPF_SALT || "fidelidade-cpf";
  return createHash("sha256").update(`${sal}:${cpf.replace(/\D/g, "")}`).digest("hex");
}

export function dataCurta(d: Date | string | null) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
}

export function horaCurta(d: Date | string) {
  return new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
}

export function quando(d: Date | string | null) {
  if (!d) return "nunca";
  const data = new Date(d);
  const dia = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const hoje = new Date();
  const dias = Math.round((Date.parse(dia(hoje)) - Date.parse(dia(data))) / 86400000);
  if (dias <= 0) return `hoje, ${horaCurta(data)}`;
  if (dias === 1) return `ontem, ${horaCurta(data)}`;
  if (dias < 30) return `há ${dias} dias`;
  return dataCurta(data);
}

export function gerarSlug(nome: string) {
  const base = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
  return base || "loja";
}

export function corValida(c: string) {
  return /^#[0-9a-fA-F]{6}$/.test(c);
}

export function numero(v: FormDataEntryValue | null, min: number, max: number, padrao: number) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? Math.min(max, Math.max(min, n)) : padrao;
}

export function texto(v: FormDataEntryValue | null, max: number) {
  return String(v ?? "").trim().slice(0, max);
}

// Cookie que lembra o cartão deste celular em cada loja
export const nomeCookieCartao = (slug: string) => `meu_cartao_${slug}`;

// "@minhaloja", "minhaloja" ou o link inteiro viram "minhaloja". Vazio se não parecer um usuário.
export function usuarioInstagram(v: string) {
  const u = v
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0];
  return /^[\w.]{1,30}$/.test(u) ? u : "";
}

// Aceita "minhaloja.com.br" ou "https://...". Vazio se não parecer um endereço.
export function siteValido(v: string) {
  const t = v.trim();
  if (!t) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    return url.hostname.includes(".") ? url.toString() : "";
  } catch {
    return "";
  }
}

// Texto claro ou escuro, conforme a cor de fundo (cor da loja no cartão)
export function corDoTexto(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  if (!Number.isFinite(n)) return "#ffffff";
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 165 ? "#0d1b33" : "#ffffff";
}

export function primeiroNome(nome: string | null | undefined) {
  return (nome || "").trim().split(/\s+/)[0] || "";
}

// Link do WhatsApp pra um celular (com 55 na frente) ou, sem número, pra escolher o contato
export function linkWhatsApp(texto: string, telefone?: string | null) {
  const d = (telefone || "").replace(/\D/g, "");
  return `https://wa.me/${d ? `55${d}` : ""}?text=${encodeURIComponent(texto)}`;
}

export function telefoneBonito(t: string | null) {
  const d = (t || "").replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t || "";
}
