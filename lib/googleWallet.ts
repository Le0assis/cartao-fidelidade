// Integração com a Google Wallet (cartão de fidelidade / loyalty).
// Docs: https://developers.google.com/wallet/retail/loyalty-cards
import { JWT } from "google-auth-library";
import jwt from "jsonwebtoken";
import { appUrl, Cartao, Loja } from "./db";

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

function logoPadrao() {
  return `${appUrl()}/logo-padrao.png`;
}

function montarClasse(loja: Loja, comLocalizacao: boolean) {
  const classe: Record<string, unknown> = {
    id: idClasse(loja),
    issuerName: loja.nome,
    programName: `Fidelidade ${loja.nome}`,
    programLogo: {
      sourceUri: { uri: loja.logo_url || logoPadrao() },
      contentDescription: { defaultValue: { language: "pt-BR", value: loja.nome } },
    },
    hexBackgroundColor: loja.cor_fundo,
    reviewStatus: "UNDER_REVIEW",
    countryCode: "BR",
  };
  // Localização da loja: o Google usa pra lembrar o cliente quando ele passa perto.
  if (comLocalizacao && loja.latitude != null && loja.longitude != null) {
    classe.merchantLocations = [{ latitude: loja.latitude, longitude: loja.longitude }];
  }
  return classe;
}

function textoCarimbos(cartao: Cartao, loja: Loja) {
  return `${Math.min(cartao.carimbos, loja.carimbos_para_premio)}/${loja.carimbos_para_premio}`;
}

function montarObjeto(cartao: Cartao, loja: Loja) {
  const pronto = cartao.carimbos >= loja.carimbos_para_premio;
  return {
    id: idObjeto(cartao),
    classId: idClasse(loja),
    state: "ACTIVE",
    accountId: cartao.codigo,
    accountName: cartao.nome,
    loyaltyPoints: {
      label: "Carimbos",
      balance: { string: textoCarimbos(cartao, loja) },
    },
    barcode: {
      type: "QR_CODE",
      value: cartao.codigo,
      alternateText: cartao.codigo,
    },
    textModulesData: [
      {
        id: "premio",
        header: pronto ? "Prêmio liberado!" : "Prêmio",
        body: pronto
          ? `Mostre este cartão no caixa e ganhe: ${loja.premio}`
          : `Junte ${loja.carimbos_para_premio} carimbos e ganhe: ${loja.premio}`,
      },
    ],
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
    if (status(e) === 400 && loja.latitude != null) {
      await enviar(false);
    } else {
      throw e;
    }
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
export function linkSalvar(cartao: Cartao, loja: Loja): string {
  const c = config()!;
  const token = jwt.sign(
    {
      iss: c.email,
      aud: "google",
      typ: "savetowallet",
      origins: [appUrl()],
      payload: { loyaltyObjects: [montarObjeto(cartao, loja)] },
    },
    c.chave,
    { algorithm: "RS256" },
  );
  return `https://pay.google.com/gp/v/save/${token}`;
}

// Atualiza o cartão na carteira do cliente depois de um carimbo ou resgate.
// Se o cliente ainda não salvou o cartão na carteira, o Google responde 404 e ignoramos.
export async function atualizarCartaoNaCarteira(cartao: Cartao, loja: Loja) {
  if (!walletAtiva()) return;
  const dados = montarObjeto(cartao, loja);
  try {
    await http().request({
      url: `${API}/loyaltyObject/${encodeURIComponent(dados.id)}`,
      method: "PATCH",
      data: {
        loyaltyPoints: dados.loyaltyPoints,
        textModulesData: dados.textModulesData,
      },
    });
  } catch (e) {
    if (status(e) === 404) return;
    console.error("Falha ao atualizar o cartão na Google Wallet", e);
  }
}
