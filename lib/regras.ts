// Regras de negócio: carimbo, presentes, indicação, alertas e rotina diária.
import { agoraSaoPaulo, carimbosDaCompra } from "./config";
import {
  aniversariantes,
  apagarCartoesIncompletos,
  bonusIndicacaoNoMes,
  buscarAtendente,
  buscarCartao,
  buscarCartaoPorId,
  Cartao,
  cartoesDoPublico,
  carimbosAtendenteUltimaHora,
  contarIndicacao,
  criarAlerta,
  criarPresente,
  darCarimbo,
  entregarPresente,
  fecharCartela,
  listarLojas,
  buscarLojaPorId,
  Loja,
  marcarAvisoSumido,
  presentesPendentes,
  Publico,
  q,
  registrarAviso,
  registrarBonus,
  sumidosParaAvisar,
} from "./db";
import { atualizarCartaoNaCarteira, enviarMensagem } from "./googleWallet";
import { limparCodigo, mostrarCodigo, reais } from "./util";

export const MENSAGENS_ERRO: Record<string, string> = {
  cartao_nao_encontrado: "Cartão não encontrado nesta loja. Confira o código.",
  cadastro_incompleto: "Esse cartão ainda não tem cadastro. Peça pro cliente tocar em \"Concluir cadastro\" no cartão.",
  carimbo_recente: "Esse cartão ganhou carimbo há poucos minutos.",
  limite_diario: "Esse cliente já atingiu o limite de carimbos de hoje.",
  compra_minima: "Valor abaixo da compra mínima pra ganhar carimbo.",
  presente_nao_encontrado: "Presente não encontrado.",
  presente_ja_entregue: "Esse presente já foi entregue.",
  presente_vencido: "Esse presente venceu.",
};

export function codigoDoErro(e: unknown) {
  const msg = String((e as Error)?.message ?? e);
  return Object.keys(MENSAGENS_ERRO).find((k) => msg.includes(k)) ?? null;
}

export class ErroRegra extends Error {}

// O que o atendente vê depois de ler o QR
export async function fichaDoCliente(loja: Loja, codigoLido: string) {
  const codigo = limparCodigo(codigoLido);
  let cartao = await buscarCartao(codigo);
  // cartão antigo que foi trocado por outro (cliente já tinha cadastro): segue pro atual
  if (cartao?.substituido_por) cartao = await buscarCartaoPorId(cartao.substituido_por);
  if (!cartao || cartao.loja_id !== loja.id) throw new ErroRegra("cartao_nao_encontrado");
  const cfg = loja.config;
  const { qtd, promo } = carimbosDaCompra(cfg);
  const primeira = cartao.visitas === 0;
  const bonus = primeira && cartao.bonus_pendente && cfg.boasvindas.ativo && cfg.boasvindas.tipo === "carimbo" ? cfg.boasvindas.carimbos : 0;
  const presenteBV = primeira && cartao.bonus_pendente && cfg.boasvindas.ativo && cfg.boasvindas.tipo === "presente" ? cfg.boasvindas.presente : null;
  const presentes = cartao.cadastro_completo ? await presentesPendentes(cartao.id) : [];
  return {
    codigo: cartao.codigo,
    codigoTela: mostrarCodigo(cartao.codigo),
    nome: cartao.nome || "Cliente sem cadastro",
    cadastroCompleto: cartao.cadastro_completo,
    carimbos: cartao.carimbos,
    meta: loja.carimbos_para_premio,
    visitas: cartao.visitas,
    primeira,
    ganho: qtd + bonus,
    bonus,
    presenteBV,
    promo,
    compraMinima: loja.compra_minima_centavos,
    presentes: presentes.map((p) => ({ id: p.id, tipo: p.tipo, descricao: p.descricao, validoAte: p.valido_ate })),
  };
}

export async function liberarCarimbo(
  loja: Loja,
  codigoLido: string,
  atendenteId: string | null,
  valorCentavos: number | null,
  opcoes: { semLimites?: boolean } = {},
) {
  const cfg = loja.config;
  const ficha = await fichaDoCliente(loja, codigoLido);
  if (!ficha.cadastroCompleto) throw new ErroRegra("cadastro_incompleto");
  if (loja.compra_minima_centavos > 0 && valorCentavos !== null && valorCentavos < loja.compra_minima_centavos) {
    throw new ErroRegra("compra_minima");
  }
  const antes = (await buscarCartao(ficha.codigo))!;
  const limites = cfg.fraude.ativo && !opcoes.semLimites;
  const { qtd } = carimbosDaCompra(cfg);

  let r: { cartao_id: string; carimbos: number; ganho: number; primeira: boolean; novos_premios: number };
  try {
    r = await darCarimbo({
      lojaId: loja.id,
      codigo: ficha.codigo,
      atendenteId,
      valor: valorCentavos,
      qtd,
      bonus: ficha.bonus,
      intervaloMin: limites ? cfg.fraude.intervaloMin : 0,
      maxDia: limites ? cfg.fraude.maxDia : 0,
    });
  } catch (e) {
    if (codigoDoErro(e) === "limite_diario") {
      await criarAlerta(
        loja.id,
        `${antes.nome} tentou mais de ${cfg.fraude.maxDia} carimbos no dia`,
        `Bloqueado no caixa${atendenteId ? ` · ${(await buscarAtendente(atendenteId))?.nome ?? ""}` : ""}`,
      );
    }
    throw e;
  }

  // Presente de boas-vindas (quando a loja escolheu presente em vez de carimbo extra)
  if (r.primeira && antes.bonus_pendente && cfg.boasvindas.ativo && cfg.boasvindas.tipo === "presente") {
    await criarPresente(loja.id, antes.id, "boasvindas", cfg.boasvindas.presente, loja.validade_premio_dias);
  }

  // Indicação: quem indicou ganha quando o amigo faz a 1ª compra
  if (r.primeira && antes.indicado_por && cfg.indicacao.ativo) await premiarIndicacao(loja, antes.indicado_por, antes);

  // Alertas de fraude
  if (cfg.fraude.ativo && atendenteId) {
    const naHora = await carimbosAtendenteUltimaHora(atendenteId);
    if (cfg.fraude.maxHoraAtendente > 0 && naHora > cfg.fraude.maxHoraAtendente) {
      const a = await buscarAtendente(atendenteId);
      await criarAlerta(
        loja.id,
        `${a?.nome ?? "Atendente"} passou de ${cfg.fraude.maxHoraAtendente} carimbos em 1 hora`,
        `Chegou a ${naHora} carimbos na última hora`,
      );
    }
  }
  if (cfg.fraude.ativo && cfg.fraude.alertaAbaixoCentavos > 0 && valorCentavos !== null && valorCentavos < cfg.fraude.alertaAbaixoCentavos) {
    await criarAlerta(loja.id, `Compra de ${reais(valorCentavos)} ganhou carimbo`, `${antes.nome} · abaixo de ${reais(cfg.fraude.alertaAbaixoCentavos)}`);
  }

  const depois = await buscarCartaoPorId(r.cartao_id);
  await atualizarCartaoNaCarteira(depois, loja);
  return { ...r, nome: antes.nome, meta: loja.carimbos_para_premio, presentes: await presentesPendentes(r.cartao_id) };
}

async function premiarIndicacao(loja: Loja, quemIndicouId: string, amigo: Cartao) {
  const cfg = loja.config.indicacao;
  const quem = await buscarCartaoPorId(quemIndicouId);
  if (!quem || !quem.cadastro_completo || quem.substituido_por || quem.loja_id !== loja.id) return;
  if ((await bonusIndicacaoNoMes(quem.id)) >= cfg.limiteMes) return;
  const n = await contarIndicacao(quem.id);
  const primeiroNome = (amigo.nome || "amigo").split(" ")[0];
  if (cfg.tipo === "carimbo") {
    await registrarBonus(loja.id, quem.id, cfg.carimbos, `Indicação: ${primeiroNome}`);
    await fecharCartela(loja, quem.id);
  } else {
    await registrarBonus(loja.id, quem.id, 0, `Indicação: ${primeiroNome}`);
    if (n % Math.max(1, cfg.aCada) === 0) await criarPresente(loja.id, quem.id, "indicacao", cfg.premio, loja.validade_premio_dias);
  }
  const atualizado = await buscarCartaoPorId(quem.id);
  await atualizarCartaoNaCarteira(atualizado, loja);
  await enviarMensagem(quem, "Sua indicação valeu!", `${primeiroNome} fez a 1ª compra. Obrigado por indicar!`);
}

export async function entregar(loja: Loja, presenteId: string, atendenteId: string | null) {
  await entregarPresente(loja.id, presenteId, atendenteId);
  const r = await q<{ cartao_id: string }>("select cartao_id from presentes where id = $1", [presenteId]);
  if (r[0]) await atualizarCartaoNaCarteira(await buscarCartaoPorId(r[0].cartao_id), loja);
}

// Aviso manual do portal: mensagem no cartão da carteira de quem está no público escolhido.
export async function enviarAviso(loja: Loja, titulo: string, texto: string, publico: Publico) {
  const cartoes = await cartoesDoPublico(loja.id, publico, loja.config.sumidos.dias);
  let entregues = 0;
  for (const c of cartoes) if (await enviarMensagem(c, titulo, texto)) entregues++;
  await registrarAviso(loja.id, titulo, texto, publico, cartoes.length);
  return { pessoas: cartoes.length, entregues };
}

function personalizar(texto: string, c: Cartao) {
  return texto.replace(/\{nome\}/gi, (c.nome || "").split(" ")[0]);
}

// Roda uma vez por dia (cron da Vercel às 10h de Brasília, ou o botão no /admin).
export async function rotinaDiaria() {
  const { dia, mes } = agoraSaoPaulo();
  const resumo: { loja: string; aniversarios: number; sumidos: number }[] = [];
  for (const { id } of await listarLojas()) {
    const loja = await buscarLojaPorId(id);
    if (!loja) continue;
    const cfg = loja.config;
    let aniversarios = 0;
    let sumidos = 0;

    if (cfg.aniversario.ativo) {
      for (const c of await aniversariantes(loja.id, dia, mes)) {
        await criarPresente(loja.id, c.id, "aniversario", `Presente de aniversário: ${cfg.aniversario.presente}`, cfg.aniversario.validadeDias);
        await atualizarCartaoNaCarteira(c, loja);
        await enviarMensagem(c, personalizar(cfg.aniversario.titulo, c), personalizar(cfg.aniversario.texto, c));
        aniversarios++;
      }
    }

    if (cfg.sumidos.ativo) {
      for (const c of await sumidosParaAvisar(loja.id, cfg.sumidos.dias)) {
        if (cfg.sumidos.beneficio) await criarPresente(loja.id, c.id, "volta", cfg.sumidos.beneficio, 14);
        await marcarAvisoSumido(c.id);
        await atualizarCartaoNaCarteira(c, loja);
        await enviarMensagem(c, personalizar(cfg.sumidos.titulo, c), personalizar(cfg.sumidos.texto, c));
        sumidos++;
      }
    }
    resumo.push({ loja: loja.slug, aniversarios, sumidos });
  }
  // Cartões que nunca concluíram o cadastro somem depois de 7 dias
  await apagarCartoesIncompletos(7);
  return resumo;
}
