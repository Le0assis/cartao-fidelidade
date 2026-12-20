import { listarAvisos, Loja } from "@/lib/db";
import { walletAtiva } from "@/lib/googleWallet";
import { quando } from "@/lib/util";
import { enviarAvisoAgora, salvarProximidade, sincronizarWallet } from "./acoes";
import type { Busca } from "./tipos";

const PUBLICOS = [
  ["todos", "Todos os clientes"],
  ["presente", "Quem tem voucher"],
  ["sumidos", "Quem sumiu"],
] as const;

export default async function AbaAvisos({ loja, busca }: { loja: Loja; busca: Busca }) {
  const cfg = loja.config;
  const enviados = await listarAvisos(loja.id);
  const wallet = walletAtiva();
  const logo = loja.logo_tipo ? `/api/logo/${loja.slug}` : "/logo-padrao.png";
  const ok = busca.ok || "";

  return (
    <div className="duas-col">
      <section className="painel pilha">
        <div>
          <h2>Aviso de proximidade</h2>
          <p className="suave pequeno">Automático: aparece quando o cliente passa perto da loja.</p>
        </div>
        <form action={salvarProximidade} className="pilha">
          <input type="hidden" name="slug" value={loja.slug} />
          <label className="check" style={{ color: "var(--tinta)" }}>
            <input type="checkbox" name="ativo" defaultChecked={cfg.proximidade.ativo} />
            <span>
              <strong>Ligado</strong>
            </span>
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
          <p className="ajuda pequeno suave">
            No Google Maps, clique com o botão direito na loja e clique nos números que aparecem: eles são copiados. Pode colar os dois juntos no campo Latitude.
          </p>
          <div className="campo">
            Raio do aviso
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
            <span className="ajuda">
              No iPhone (Apple Wallet) o raio escolhido é respeitado. Na Google Wallet, o Google decide a distância e quando mostrar, perto da loja.
            </span>
          </div>
          <label className="campo">
            Mensagem
            <input className="entrada" name="mensagem" defaultValue={cfg.proximidade.mensagem} maxLength={120} />
          </label>
          <div className="notificacao">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="logo" src={logo} alt="" />
            <div>
              <div className="mini suave">{loja.nome} · agora</div>
              <strong>Você está pertinho!</strong>
              <p className="pequeno suave">{cfg.proximidade.mensagem}</p>
            </div>
          </div>
          <div className="linha-acoes">
            <button className="btn btn-primario">Salvar</button>
            {ok === "prox" && <span className="selo selo-ok">Salvo{wallet ? " e enviado pra Google Wallet" : ""}</span>}
          </div>
        </form>

        {wallet ? (
          <form action={sincronizarWallet} className="linha-acoes">
            <input type="hidden" name="slug" value={loja.slug} />
            <button className="btn btn-secundario">Atualizar cartões na Google Wallet</button>
            {ok === "wallet" && <span className="selo selo-ok">Loja atualizada. Os cartões dos clientes vão mudar em instantes.</span>}
            {busca.erro === "wallet" && <span className="selo selo-atencao">A Google Wallet recusou. Veja o log.</span>}
          </form>
        ) : (
          <p className="nota">A Google Wallet ainda não está configurada no servidor. O cartão web funciona normalmente.</p>
        )}
      </section>

      <div className="pilha">
        <section className="painel pilha">
          <div>
            <h2>Enviar aviso agora</h2>
            <p className="suave pequeno">Uma mensagem pra quem salvou o cartão. O Google limita os avisos por dia.</p>
          </div>
          <form action={enviarAvisoAgora} className="pilha">
            <input type="hidden" name="slug" value={loja.slug} />
            <label className="campo">
              Título
              <input className="entrada" name="titulo" required maxLength={60} placeholder="Tarde em dobro!" />
            </label>
            <label className="campo">
              Mensagem
              <textarea className="entrada" name="texto" required maxLength={200} placeholder="Até as 18h, cada compra vale 2 carimbos. Te esperamos!" />
            </label>
            <div className="pilulas">
              {PUBLICOS.map(([v, t], i) => (
                <label key={v} className="pilula">
                  <input type="radio" name="publico" value={v} defaultChecked={i === 0} />
                  {t}
                </label>
              ))}
            </div>
            {busca.erro === "aviso" && <p className="aviso aviso-erro">Preencha título e mensagem.</p>}
            {ok.startsWith("enviado-") && (
              <p className="aviso aviso-ok">
                Aviso registrado para {ok.slice(8)} pessoa(s).{wallet ? "" : " A Google Wallet não está configurada: ele aparece só no cartão web."}
              </p>
            )}
            <button className="btn btn-primario">Enviar aviso</button>
          </form>
        </section>

        <section className="painel">
          <h2>Enviados</h2>
          {enviados.length === 0 ? (
            <p className="vazio">Nenhum aviso ainda.</p>
          ) : (
            <div className="lista">
              {enviados.map((e, i) => (
                <div key={i}>
                  <strong>{e.titulo}</strong>
                  <div className="pequeno suave">
                    {PUBLICOS.find(([v]) => v === e.publico)?.[1] ?? e.publico} · {e.pessoas} pessoa(s) · {quando(e.criado_em)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
