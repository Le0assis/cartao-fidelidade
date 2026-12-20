import { contarPublicos, listarAvisos, Loja, Publico } from "@/lib/db";
import { walletAtiva } from "@/lib/googleWallet";
import { quando } from "@/lib/util";
import Icone from "../../Icone";
import { enviarAvisoAgora, salvarProximidade, sincronizarWallet } from "./acoes";
import type { Busca } from "./tipos";

const PUBLICOS: [Publico, string][] = [
  ["todos", "Todos"],
  ["quase", "Quase no prêmio"],
  ["presente", "Com prêmio"],
  ["sumidos", "Sumidos"],
];

function Notificacao({ loja, logo, titulo, texto, quandoTxt = "agora" }: { loja: string; logo: string | null; titulo: string; texto: string; quandoTxt?: string }) {
  return (
    <div className="notificacao">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="logo" src={logo} alt="" />
      ) : (
        <span className="marca-quadrada" style={{ width: 28, height: 28, fontSize: 13 }}>
          {loja.slice(0, 1)}
        </span>
      )}
      <div className="pilha-p" style={{ gap: 2 }}>
        <span className="mini suave">
          {loja} · {quandoTxt}
        </span>
        <strong className="pequeno">{titulo}</strong>
        <span className="pequeno">{texto}</span>
      </div>
    </div>
  );
}

export default async function AbaAvisos({ loja, busca }: { loja: Loja; busca: Busca }) {
  const cfg = loja.config;
  const [enviados, contas] = await Promise.all([listarAvisos(loja.id), contarPublicos(loja.id, cfg.sumidos.dias, loja.carimbos_para_premio)]);
  const wallet = walletAtiva();
  const logo = loja.logo_tipo ? `/api/logo/${loja.slug}` : null;
  const ok = busca.ok || "";
  const publicoInicial = PUBLICOS.some(([v]) => v === busca.publico) ? (busca.publico as Publico) : "todos";
  const exemplo =
    publicoInicial === "quase"
      ? { titulo: "Falta pouco pro seu prêmio", texto: `Passa aqui essa semana: mais uma visita e ${loja.premio.toLowerCase()} é seu.` }
      : { titulo: "Tarde em dobro!", texto: "Até as 18h, cada compra vale 2 carimbos. Te esperamos!" };

  return (
    <div className="duas-col" style={{ gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)" }}>
      <section className="painel pilha">
        <div className="pilha-p" style={{ gap: 4 }}>
          <h2>Enviar aviso agora</h2>
          <p className="suave pequeno">Chega como notificação no cartão de quem salvou na carteira e aparece na frente do cartão por 7 dias. O Google limita a quantidade por dia.</p>
        </div>
        <form action={enviarAvisoAgora} className="pilha">
          <input type="hidden" name="slug" value={loja.slug} />
          <fieldset className="campo" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ marginBottom: 6 }}>Para quem</legend>
            <div className="pilulas">
              {PUBLICOS.map(([v, t]) => (
                <label key={v} className="pilula">
                  <input type="radio" name="publico" value={v} defaultChecked={v === publicoInicial} />
                  {t} <span className="conta">{contas[v]}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="campo">
            Título
            <input className="entrada" name="titulo" required maxLength={60} placeholder={exemplo.titulo} />
            <span className="ajuda">Aparece em negrito na notificação. Curto e claro.</span>
          </label>
          <label className="campo">
            Mensagem
            <textarea className="entrada" name="texto" required maxLength={200} placeholder={exemplo.texto} />
          </label>
          <Notificacao loja={loja.nome} logo={logo} titulo={exemplo.titulo} texto={exemplo.texto} />
          {busca.erro === "aviso" && <p className="aviso aviso-erro">Preencha o título e a mensagem.</p>}
          {ok.startsWith("enviado-") && (
            <p className="aviso aviso-ok">
              Aviso registrado para {ok.slice(8)} pessoa(s).{wallet ? "" : " A Google Carteira não está configurada: ele aparece só no cartão web."}
            </p>
          )}
          <div className="linha-acoes">
            <button className="btn btn-primario">
              <Icone nome="avisos" />
              Enviar aviso
            </button>
          </div>
        </form>
      </section>

      <div className="pilha" style={{ gap: 24 }}>
        <section className="painel pilha">
          <div className="pilha-p" style={{ gap: 4 }}>
            <h2>Aviso de proximidade</h2>
            <p className="suave pequeno">Aparece sozinho quando o cliente passa perto da loja.</p>
          </div>
          <form action={salvarProximidade} className="pilha">
            <input type="hidden" name="slug" value={loja.slug} />
            <label className="check">
              <input type="checkbox" name="ativo" defaultChecked={cfg.proximidade.ativo} />
              <strong>Ligado</strong>
            </label>
            <label className="campo">
              Endereço da loja
              <input className="entrada" name="endereco" defaultValue={loja.endereco ?? ""} placeholder="Rua das Flores, 120 · Centro" />
            </label>
            <div className="grade-campos" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <label className="campo">
                Latitude
                <input className="entrada" name="latitude" defaultValue={loja.latitude ?? ""} placeholder="-23.5505" />
              </label>
              <label className="campo">
                Longitude
                <input className="entrada" name="longitude" defaultValue={loja.longitude ?? ""} placeholder="-46.6333" />
              </label>
            </div>
            <p className="ajuda">No Google Maps, clique com o botão direito na loja e clique nos números: eles são copiados. Pode colar os dois juntos em Latitude.</p>
            <fieldset className="campo" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ marginBottom: 6 }}>Raio</legend>
              <div className="pilulas">
                {[
                  [200, "200 m"],
                  [500, "500 m"],
                  [1000, "1 km"],
                  [2000, "2 km"],
                ].map(([v, t]) => (
                  <label key={v} className="pilula">
                    <input type="radio" name="raio" value={v} defaultChecked={cfg.proximidade.raio === v} />
                    {t}
                  </label>
                ))}
              </div>
              <span className="ajuda">Na Google Carteira quem decide a distância é o Google. O raio vale pra Apple Wallet, quando ela entrar.</span>
            </fieldset>
            <label className="campo">
              Mensagem
              <input className="entrada" name="mensagem" defaultValue={cfg.proximidade.mensagem} maxLength={120} />
            </label>
            <Notificacao loja={loja.nome} logo={logo} titulo="Você está pertinho!" texto={cfg.proximidade.mensagem} />
            <div className="linha-acoes">
              <button className="btn btn-primario">Salvar</button>
              {ok === "prox" && <span className="selo selo-ok">Salvo{wallet ? " e enviado pra Google Carteira" : ""}</span>}
            </div>
          </form>
          {wallet ? (
            <form action={sincronizarWallet} className="linha-acoes">
              <input type="hidden" name="slug" value={loja.slug} />
              <button className="btn btn-secundario">Atualizar cartões na Google Carteira</button>
              {ok === "wallet" && <span className="selo selo-ok">Os cartões vão mudar em instantes</span>}
              {busca.erro === "wallet" && <span className="selo selo-atencao">A Google Carteira recusou. Veja o log.</span>}
            </form>
          ) : (
            <p className="nota">A Google Carteira ainda não está configurada no servidor. O cartão web funciona normalmente.</p>
          )}
        </section>

        <section className="painel pilha" style={{ gap: 4 }}>
          <h2>Enviados</h2>
          {enviados.length === 0 ? (
            <p className="vazio">Nenhum aviso ainda.</p>
          ) : (
            <ul className="lista">
              {enviados.map((e, i) => (
                <li key={i} className="pilha-p" style={{ gap: 2 }}>
                  <strong>{e.titulo}</strong>
                  <span className="pequeno suave">
                    {PUBLICOS.find(([v]) => v === e.publico)?.[1] ?? e.publico} · {e.pessoas} pessoa(s) · {quando(e.criado_em)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
