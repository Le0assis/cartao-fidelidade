// Integração com a Google Wallet (cartão de fidelidade / loyalty).
// Docs: https://developers.google.com/wallet/retail/loyalty-cards
import { JWT } from "google-auth-library";
import jwt from "jsonwebtoken";
import { appUrl, Cartao, Loja, presentesPendentes } from "./db";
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

function montarClasse(loja: Loja, comLocalizacao: boolean) {
  const classe: Record<string, unknown> = {
    id: idClasse(loja),
    issuerName: loja.nome,
    programName: loja.nome_programa,
    programLogo: {
      sourceUri: { uri: logoDaLoja(loja) },
      contentDescription: { defaultValue: { language: "pt-BR", value: loja.nome } },
    },
    hexBackgroundColor: loja.cor_fundo,
    reviewStatus: "UNDER_REVIEW",
    countryCode: "BR",
  };
  // Localização da loja: o Google decide quando lembrar o cliente que está perto.
  if (comLocalizacao && loja.config.proximidade.ativo && loja.latitude != null && loja.longitude != null) {
    classe.merchantLocations = [{ latitude: loja.latitude, longitude: loja.longitude }];
  }
  return classe;
}

async function montarObjeto(cartao: Cartao, loja: Loja) {
  const presentes = cartao.cadastro_completo ? await presentesPendentes(cartao.id) : [];
  const modulos: { id: string; header: string; body: string }[] = [];
  if (!cartao.cadastro_completo) {
    modulos.push({
      id: "cadastro",
      header: "Conclua seu cadastro",
      body: "Toque em \"Ver meu cartão\" e conclua o cadastro pra começar a juntar carimbos.",
    });
  }
  if (presentes.length) {
    modulos.push({
      id: "presentes",
      header: presentes.length > 1 ? `${presentes.length} presentes pra retirar` : "Presente pra retirar",
      body: presentes.map((p) => p.descricao).join(" · ") + ". Mostre este cartão no caixa.",
    });
  }
  modulos.push({
    id: "regras",
    header: "Prêmio",
    body: `${loja.carimbos_para_premio} carimbos = ${loja.premio}. Vale ${loja.validade_premio_dias} dias.`,
  });
  // Mensagem de boas-vindas que já vem dentro do cartão quando ele é salvo
  const bv = loja.config.boasvindas;
  const mensagens =
    !cartao.cadastro_completo && bv.ativo ? [{ id: "boasvindas", header: bv.titulo, body: bv.texto, messageType: "TEXT" }] : undefined;
  return {
    id: idObjeto(cartao),
    ...(mensagens ? { messages: mensagens } : {}),
    classId: idClasse(loja),
    state: "ACTIVE",
    accountId: mostrarCodigo(cartao.codigo),
    accountName: cartao.nome || "Cliente",
    loyaltyPoints: {
      label: "Carimbos",
      balance: { string: `${cartao.carimbos}/${loja.carimbos_para_premio}` },
    },
    barcode: { type: "QR_CODE", value: cartao.codigo, alternateText: mostrarCodigo(cartao.codigo) },
    textModulesData: modulos,
    linksModuleData: {
      uris: [{ uri: `${appUrl()}/c/${cartao.codigo}`, description: "Ver meu cartão", id: "cartao_web" }],
    },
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

// Atualiza o cartão na carteira do cliente depois de um carimbo, presente ou cadastro.
// Se o cliente ainda não salvou o cartão na carteira, o Google responde 404 e ignoramos.
export async function atualizarCartaoNaCarteira(cartao: Cartao | null, loja: Loja) {
  if (!cartao || !walletAtiva()) return;
  const dados = await montarObjeto(cartao, loja);
  try {
    await http().request({
      url: `${API}/loyaltyObject/${encodeURIComponent(dados.id)}`,
      method: "PATCH",
      data: { accountName: dados.accountName, loyaltyPoints: dados.loyaltyPoints, textModulesData: dados.textModulesData },
    });
  } catch (e) {
    if (status(e) === 404) return;
    console.error("Falha ao atualizar o cartão na Google Wallet", e);
  }
}

// Manda uma mensagem que aparece no cartão e gera notificação no celular.
// O Google limita as notificações por cartão por dia; acima disso a mensagem entra sem avisar.
export async function enviarMensagem(cartao: Cartao, titulo: string, texto: string): Promise<boolean> {
  if (!walletAtiva()) return false;
  try {
    await http().request({
      url: `${API}/loyaltyObject/${encodeURIComponent(idObjeto(cartao))}/addMessage`,
      method: "POST",
      data: {
        message: {
          id: `m${Date.now()}${Math.floor(Math.random() * 1000)}`,
          header: titulo,
          body: texto,
          messageType: "TEXT_AND_NOTIFY",
        },
      },
    });
    return true;
  } catch (e) {
    if (status(e) !== 404) console.error("Falha ao mandar mensagem pela Google Wallet", e);
    return false;
  }
}
