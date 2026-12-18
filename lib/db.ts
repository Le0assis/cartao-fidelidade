// Acesso ao Supabase. Só roda no servidor (usa a chave service_role).
import { createClient, SupabaseClient } from "@supabase/supabase-js";

export type Loja = {
  id: string;
  slug: string;
  nome: string;
  cor_fundo: string;
  logo_url: string | null;
  carimbos_para_premio: number;
  premio: string;
  mensagem_proximidade: string | null;
  latitude: number | null;
  longitude: number | null;
  pin_atendente_hash: string;
  pin_painel_hash: string;
  intervalo_min_carimbo_min: number;
};

export type Cartao = {
  id: string;
  loja_id: string;
  codigo: string;
  nome: string;
  telefone: string;
  carimbos: number;
  premios_resgatados: number;
  ultimo_carimbo_em: string | null;
  criado_em: string;
};

let cliente: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (!cliente) {
    const url = process.env.SUPABASE_URL;
    const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !chave) {
      throw new Error("Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente.");
    }
    cliente = createClient(url, chave, { auth: { persistSession: false } });
  }
  return cliente;
}

export async function buscarLoja(slug: string): Promise<Loja | null> {
  const { data, error } = await db().from("lojas").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data as Loja | null;
}

export async function buscarLojaPorId(id: string): Promise<Loja | null> {
  const { data, error } = await db().from("lojas").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Loja | null;
}

export async function buscarCartao(codigo: string): Promise<Cartao | null> {
  const { data, error } = await db().from("cartoes").select("*").eq("codigo", codigo).maybeSingle();
  if (error) throw error;
  return data as Cartao | null;
}

export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}
