// Configurações da loja que ficam no campo "config" (jsonb).
// Tudo tem valor padrão: uma loja nova já funciona sem configurar nada.

export type RegraHorario = {
  dias: number[]; // 0 = domingo ... 6 = sábado
  de: string; // "14:00"
  ate: string; // "17:00"
  tipo: "dobro" | "mais1";
};

export type ConfigLoja = {
  boasvindas: { ativo: boolean; tipo: "carimbo" | "presente"; carimbos: number; presente: string; titulo: string; texto: string };
  aniversario: { ativo: boolean; presente: string; validadeDias: number; titulo: string; texto: string };
  sumidos: { ativo: boolean; dias: number; beneficio: string; titulo: string; texto: string };
  indicacao: { ativo: boolean; tipo: "carimbo" | "parte"; carimbos: number; aCada: number; premio: string; limiteMes: number };
  horarios: { ativo: boolean; regras: RegraHorario[] };
  fraude: { ativo: boolean; maxDia: number; intervaloMin: number; maxHoraAtendente: number; alertaAbaixoCentavos: number };
  privacidade: { pedirCpf: boolean; pedirAniversario: boolean; limparIncompletos: boolean };
  proximidade: { ativo: boolean; raio: number; mensagem: string };
  // Links que aparecem no cartão da carteira (vazio = não aparece)
  links: { instagram: string; site: string };
};

export const CONFIG_PADRAO: ConfigLoja = {
  boasvindas: {
    ativo: true,
    tipo: "carimbo",
    carimbos: 1,
    presente: "Cobertura grátis",
    titulo: "Bem-vindo ao clube!",
    texto: "Conclua seu cadastro e sua 1ª compra vale carimbo extra.",
  },
  aniversario: {
    ativo: true,
    presente: "1 bola extra",
    validadeDias: 7,
    titulo: "Feliz aniversário!",
    texto: "Hoje tem presente pra você. Passa aqui!",
  },
  sumidos: {
    ativo: true,
    dias: 30,
    beneficio: "",
    titulo: "Sentimos sua falta!",
    texto: "Volta essa semana: seu próximo carimbo te espera.",
  },
  indicacao: { ativo: true, tipo: "carimbo", carimbos: 1, aCada: 3, premio: "1 casquinha grátis", limiteMes: 5 },
  horarios: { ativo: false, regras: [] },
  fraude: { ativo: true, maxDia: 2, intervaloMin: 5, maxHoraAtendente: 20, alertaAbaixoCentavos: 0 },
  privacidade: { pedirCpf: true, pedirAniversario: true, limparIncompletos: true },
  proximidade: { ativo: true, raio: 500, mensagem: "Passa aqui: seu próximo carimbo te espera!" },
  links: { instagram: "", site: "" },
};

function objeto(v: unknown): Record<string, unknown> {
  if (typeof v === "string") {
    try {
      return objeto(JSON.parse(v));
    } catch {
      return {};
    }
  }
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

// Junta o que está salvo com os padrões, ignorando campos de tipo errado.
export function lerConfig(salvo: unknown): ConfigLoja {
  const s = objeto(salvo);
  const saida = {} as Record<string, unknown>;
  for (const [secao, padrao] of Object.entries(CONFIG_PADRAO)) {
    const atual = objeto(s[secao]);
    const junto: Record<string, unknown> = {};
    for (const [campo, valorPadrao] of Object.entries(padrao)) {
      const v = atual[campo];
      junto[campo] =
        v !== undefined && v !== null && typeof v === typeof valorPadrao && Array.isArray(v) === Array.isArray(valorPadrao)
          ? v
          : valorPadrao;
    }
    saida[secao] = junto;
  }
  const cfg = saida as ConfigLoja;
  cfg.horarios.regras = cfg.horarios.regras.filter(
    (r) => r && Array.isArray(r.dias) && /^\d\d:\d\d$/.test(r.de) && /^\d\d:\d\d$/.test(r.ate) && (r.tipo === "dobro" || r.tipo === "mais1"),
  );
  return cfg;
}

export const NOMES_DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function descreverRegra(r: RegraHorario) {
  const ordem = [1, 2, 3, 4, 5, 6, 0];
  const dias = ordem.filter((d) => r.dias.includes(d)).map((d) => NOMES_DIAS[d]);
  const quando = r.de === "00:00" && r.ate === "23:59" ? "o dia todo" : `${r.de.replace(":00", "h")} às ${r.ate.replace(":00", "h")}`;
  return {
    beneficio: r.tipo === "dobro" ? "Carimbo em dobro" : "+1 carimbo",
    quando: `${dias.join(", ") || "Nenhum dia"} · ${quando}`,
  };
}

// Hora e dia da semana agora em São Paulo
export function agoraSaoPaulo(data = new Date()) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "numeric",
    hourCycle: "h23",
  }).formatToParts(data);
  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "";
  const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p("weekday"));
  return { diaSemana: dia, hora: `${p("hour")}:${p("minute")}`, dia: Number(p("day")), mes: Number(p("month")) };
}

// Quantos carimbos vale uma compra agora, com a promoção por horário.
export function carimbosDaCompra(cfg: ConfigLoja, data = new Date()): { qtd: number; promo: string | null } {
  if (!cfg.horarios.ativo) return { qtd: 1, promo: null };
  const { diaSemana, hora } = agoraSaoPaulo(data);
  let qtd = 1;
  let promo: string | null = null;
  for (const r of cfg.horarios.regras) {
    if (!r.dias.includes(diaSemana) || hora < r.de || hora > r.ate) continue;
    // "dobro" e "+1" dão o mesmo resultado numa compra comum (1 vira 2); fica o nome que o lojista escolheu
    const valor = 2;
    if (valor > qtd) {
      qtd = valor;
      promo = descreverRegra(r).beneficio;
    }
  }
  return { qtd, promo };
}
