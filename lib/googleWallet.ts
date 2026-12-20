// Integração com a Google Wallet (cartão de fidelidade / loyalty).
// Docs: https://developers.google.com/wallet/retail/loyalty-cards
import { JWT } from "google-auth-library";
import jwt from "jsonwebtoken";
import { appUrl, Cartao, cartoesEmUso, Loja, presentesPendentes } from "./db";
import { mostrarCodigo } from "./util";

const API = "https://walletobjects.googleapis.com/walletobjects/v1";

function config() {
  const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const chave = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!issuerId || !email || !chave) return null;
  return { issuerId, email, chave };
}

export function walletAtiva(): boolean {
  return config() !== null;
}

let cliente: JWT | null = null;
function http(): JWT {
  const c = config();
  if (!c) throw new Error("Google Wallet não configurada.");
  if (!cliente) {
    cliente = new JWT({
      email: c.email,
      key: c.chave,
      scopes: ["https://www.googleapis.com/auth/wallet_object.issuer"],
    });
  }
  return cliente;
}

function idSeguro(texto: string) {
  return texto.replace(/[^\w.-]/g, "_");
}

export function idClasse(loja: Loja) {
  return `${config()!.issuerId}.loja_${idSeguro(loja.slug)}`;
}

export function idObjeto(cartao: Cartao) {
  return `${config()!.issuerId}.cartao_${idSeguro(cartao.codigo)}`;
}

function logoDaLoja(loja: Loja) {
  return loja.logo_tipo ? `${appUrl()}/api/logo/${loja.slug}` : `${appUrl()}/logo-padrao.png`;
}

const texto = (valor: string) => ({ defaultValue: { language: "pt-BR", value: valor } });

// Campos que aparecem na frente do cartão. Campo que não existe no cartão some da linha.
const campo = (caminho: string) => ({ firstValue: { fields: [{ fieldPath: caminho }] } });
const FRENTE = {
  cardTemplateOverride: {
    cardRowTemplateInfos: [
      { oneItem: { item: campo("object.textModulesData['aviso']") } },
      {
        twoItems: {
          startItem: campo("class.textModulesData['premio']"),
          endItem: campo("object.textModulesData['falta']"),
        },
      },
      { oneItem: { item: campo("object.textModulesData['presentes']") } },
    ],
  },
};

// Links da loja (Instagram e site). Ficam na classe: mudou no portal, muda em todos os cartões.
function linksDaLoja(loja: Loja) {
  const uris: { uri: string; description: string; id: string }[] = [];
  const { instagram, site } = loja.config.links;
  if (instagram) uris.push({ uri: `https://instagram.com/${instagram}`, description: `Instagram @${instagram}`, id: "instagram" });
  if (site) uris.push({ uri: site, description: "Site da loja", id: "site" });
  return uris;
}

function montarClasse(loja: Loja, comLocalizacao: boolean) {
  const links = linksDaLoja(loja);
  const classe: Record<string, unknown> = {
    id: idClasse(loja),
    issuerName: loja.nome,
    programName: loja.nome_programa,
    programLogo: { sourceUri: { uri: logoDaLoja(loja) }, contentDescription: texto(loja.nome) },
    hexBackgroundColor: loja.cor_fundo,
    reviewStatus: "UNDER_REVIEW",
    countryCode: "BR",
    // As regras do prêmio ficam na classe: ao mudar a promoção, todos os cartões mudam juntos.
    textModulesData: [
      { id: "premio", header: `Prêmio com ${loja.carimbos_para_premio} carimbos`, body: loja.premio },
      {
        id: "regras",
        header: "Como funciona",
        body: `A cada compra você ganha um carimbo. Com ${loja.carimbos_para_premio} carimbos você ganha ${loja.premio}. O prêmio vale ${loja.validade_premio_dias} dias.`,
      },
    ],
    classTemplateInfo: FRENTE,
    ...(links.length ? { linksModuleData: { uris: links } } : {}),
  };
  // Localização da loja: o Google decide quando lembrar o cliente que está perto.
  if (comLocalizacao && loja.config.proximidade.ativo && loja.latitude != null && loja.longitude != null) {
    classe.merchantLocations = [{ latitude: loja.latitude, longitude: loja.longitude }];
  }
  return classe;
}

// Imagem com a cartela de carimbos desenhada. A URL muda a cada carimbo, então o Google baixa de novo.
function imagemCarimbos(cartao: Cartao, loja: Loja) {
  const p = new URLSearchParams({
    n: String(cartao.carimbos),
    m: String(loja.carimbos_para_premio),
    cor: loja.cor_fundo.replace("#", ""),
  });
  return `${appUrl()}/api/wallet/carimbos?${p}`;
}

type Mensagem = { id: string; header: string; body: string; displayInterval?: { end?: { date?: string } } };

// O aviso mais recente que ainda vale, pra mostrar na frente do cartão.
function avisoAtual(mensagens: Mensagem[] | undefined): Mensagem | null {
  const agora = Date.now();
  const quando = (m: Mensagem) => Number(m.id.match(/^m(\d{13})/)?.[1] ?? 0);
  const validas = (mensagens ?? []).filter((m) => !m.displayInterval?.end?.date || Date.parse(m.displayInterval.end.date) > agora);
  return validas.sort((a, b) => quando(b) - quando(a))[0] ?? null;
}

type Modulo = { id: string; header: string; body: string };

async function montarModulos(cartao: Cartao, loja: Loja, aviso: Mensagem | null) {
  const presentes = cartao.cadastro_completo ? await presentesPendentes(cartao.id) : [];
  const modulos: Modulo[] = [];
  if (aviso) modulos.push({ id: "aviso", header: aviso.header, body: aviso.body });
  if (!cartao.cadastro_completo) {
    modulos.push({
      id: "cadastro",
      header: "Conclua seu cadastro",
      body: "Toque em \"Ver meu cartão\" e conclua o cadastro pra começar a juntar carimbos.",
    });
  } else {
    const falta = loja.carimbos_para_premio - cartao.carimbos;
    modulos.push(
      falta > 0
        ? { id: "falta", header: "Faltam", body: falta === 1 ? "1 carimbo" : `${falta} carimbos` }
        : { id: "falta", header: "Cartela", body: "Completa!" },
    );
  }
  if (presentes.length) {
    modulos.push({
      id: "presentes",
      header: presentes.length > 1 ? `${presentes.length} presentes pra retirar` : "Presente pra retirar",
      body: presentes.map((p) => p.descricao).join(" · ") + ". Mostre este cartão no caixa.",
    });
  }
  return modulos;
}

// Partes do cartão que mudam com o tempo (carimbos, presentes, aviso, imagem).
async function camposVariaveis(cartao: Cartao, loja: Loja, aviso: Mensagem | null) {
  return {
    accountName: cartao.nome || "Cliente",
    loyaltyPoints: {
      label: "Carimbos",
      balance: { string: `${Math.min(cartao.carimbos, loja.carimbos_para_premio)}/${loja.carimbos_para_premio}` },
    },
    heroImage: {
      sourceUri: { uri: imagemCarimbos(cartao, loja) },
      contentDescription: texto(`${cartao.carimbos} de ${loja.carimbos_para_premio} carimbos`),
    },
    textModulesData: await montarModulos(cartao, loja, aviso),
    linksModuleData: {
      uris: [{ uri: `${appUrl()}/c/${cartao.codigo}`, description: "Ver meu cartão", id: "cartao_web" }],
    },
  };
}

async function montarObjeto(cartao: Cartao, loja: Loja) {
  // Mensagem de boas-vindas que já vem dentro do cartão quando ele é salvo
  const bv = loja.config.boasvindas;
  const mensagens: Mensagem[] | undefined =
    !cartao.cadastro_completo && bv.ativo ? [{ id: "boasvindas", header: bv.titulo, body: bv.texto }] : undefined;
  return {
    id: idObjeto(cartao),
    ...(mensagens ? { messages: mensagens.map((m) => ({ ...m, messageType: "TEXT" })) } : {}),
    classId: idClasse(loja),
    state: "ACTIVE",
    accountId: mostrarCodigo(cartao.codigo),
    barcode: { type: "QR_CODE", value: cartao.codigo, alternateText: mostrarCodigo(cartao.codigo) },
    ...(await camposVariaveis(cartao, loja, avisoAtual(mensagens))),
  };
}

function status(e: unknown): number | undefined {
  return (e as { response?: { status?: number } })?.response?.status;
}

// Cria ou atualiza a "classe" da loja (o modelo do cartão).
export async function sincronizarClasse(loja: Loja) {
  const id = idClasse(loja);
  const enviar = async (comLocalizacao: boolean) => {
    const dados = montarClasse(loja, comLocalizacao);
    try {
      await http().request({ url: `${API}/loyaltyClass/${encodeURIComponent(id)}`, method: "GET" });
      await http().request({ url: `${API}/loyaltyClass/${encodeURIComponent(id)}`, method: "PUT", data: dados });
    } catch (e) {
      if (status(e) !== 404) throw e;
      await http().request({ url: `${API}/loyaltyClass`, method: "POST", data: dados });
    }
  };
  try {
    await enviar(true);
  } catch (e) {
    // Se a API recusar o campo de localização, tenta de novo sem ele.
    if (status(e) === 400 && loja.latitude != null) await enviar(false);
    else throw e;
  }
}

export async function garantirClasse(loja: Loja) {
  try {
    await http().request({ url: `${API}/loyaltyClass/${encodeURIComponent(idClasse(loja))}`, method: "GET" });
  } catch (e) {
    if (status(e) !== 404) throw e;
    await sincronizarClasse(loja);
  }
}

// Link "Salvar no Google Wallet". O objeto do cartão vai dentro do JWT assinado.
export async function linkSalvar(cartao: Cartao, loja: Loja): Promise<string> {
  const c = config()!;
  const token = jwt.sign(
    {
      iss: c.email,
      aud: "google",
      typ: "savetowallet",
      origins: [appUrl()],
      payload: { loyaltyObjects: [await montarObjeto(cartao, loja)] },
    },
    c.chave,
    { algorithm: "RS256" },
  );
  return `https://pay.google.com/gp/v/save/${token}`;
}

// Atualiza o cartão na carteira do cliente depois de um carimbo, presente, cadastro ou mudança da promoção.
// Se o cliente ainda não salvou o cartão na carteira, o Google responde 404 e ignoramos.
export async function atualizarCartaoNaCarteira(cartao: Cartao | null, loja: Loja) {
  if (!cartao || !walletAtiva()) return;
  const url = `${API}/loyaltyObject/${encodeURIComponent(idObjeto(cartao))}`;
  try {
    // Lê o cartão pra manter na frente o aviso mais recente
    const atual = await http().request<{ messages?: Mensagem[] }>({ url, method: "GET" });
    await http().request({ url, method: "PATCH", data: await camposVariaveis(cartao, loja, avisoAtual(atual.data.messages)) });
  } catch (e) {
    if (status(e) === 404) return;
    console.error("Falha ao atualizar o cartão na Google Wallet", e);
  }
}

// Depois de mudar a promoção, o visual ou os links: atualiza a loja e todos os cartões já salvos.
export async function atualizarTodosNaCarteira(loja: Loja) {
  if (!walletAtiva()) return;
  await sincronizarClasse(loja);
  const fila = await cartoesEmUso(loja.id);
  const trabalhar = async () => {
    for (let c = fila.pop(); c; c = fila.pop()) await atualizarCartaoNaCarteira(c, loja);
  };
  await Promise.all(Array.from({ length: 5 }, trabalhar));
}

// Avisos ficam no cartão por este tempo; depois somem da frente e dos detalhes.
const DIAS_AVISO = 7;

// Manda uma mensagem que gera notificação no celular e fica em destaque na frente do cartão.
// O Google limita as notificações por cartão por dia; acima disso a mensagem entra sem avisar.
export async function enviarMensagem(cartao: Cartao, loja: Loja, titulo: string, corpo: string): Promise<boolean> {
  if (!walletAtiva()) return false;
  const url = `${API}/loyaltyObject/${encodeURIComponent(idObjeto(cartao))}`;
  const mensagem: Mensagem = {
    id: `m${Date.now()}${Math.floor(Math.random() * 1000)}`,
    header: titulo,
    body: corpo,
    displayInterval: { end: { date: new Date(Date.now() + DIAS_AVISO * 86_400_000).toISOString() } },
  };
  try {
    await http().request({ url: `${url}/addMessage`, method: "POST", data: { message: { ...mensagem, messageType: "TEXT_AND_NOTIFY" } } });
  } catch (e) {
    if (status(e) !== 404) console.error("Falha ao mandar mensagem pela Google Wallet", e);
    return false;
  }
  try {
    await http().request({ url, method: "PATCH", data: await camposVariaveis(cartao, loja, mensagem) });
  } catch (e) {
    console.error("Mensagem enviada, mas falhou ao pôr o aviso na frente do cartão", e);
  }
  return true;
}
