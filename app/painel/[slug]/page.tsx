// Painel do lojista: números do piloto e QR de adesão pra imprimir.
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { appUrl, buscarLoja, db } from "@/lib/db";
import { sincronizarClasse, walletAtiva } from "@/lib/googleWallet";
import { conferirPin, criarSessao, temSessao } from "@/lib/sessao";

export const dynamic = "force-dynamic";

async function entrar(formData: FormData) {
  "use server";
  const slug = String(formData.get("slug") || "");
  const pin = String(formData.get("pin") || "");
  const loja = await buscarLoja(slug);
  if (!loja) notFound();
  if (!conferirPin(pin, loja.pin_painel_hash)) redirect(`/painel/${slug}?erro=1`);
  await criarSessao("painel", slug);
  redirect(`/painel/${slug}`);
}

async function sincronizar(formData: FormData) {
  "use server";
  const slug = String(formData.get("slug") || "");
  if (!(await temSessao("painel", slug))) redirect(`/painel/${slug}`);
  const loja = await buscarLoja(slug);
  if (!loja) notFound();
  try {
    await sincronizarClasse(loja);
  } catch (e) {
    console.error(e);
    redirect(`/painel/${slug}?wallet=erro`);
  }
  redirect(`/painel/${slug}?wallet=ok`);
}

export default async function Painel({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ erro?: string; wallet?: string }>;
}) {
  const { slug } = await params;
  const { erro, wallet } = await searchParams;
  const loja = await buscarLoja(slug);
  if (!loja) notFound();

  if (!(await temSessao("painel", slug))) {
    return (
      <main>
        <h1>{loja.nome}</h1>
        <p className="suave">Painel da loja</p>
        <form action={entrar} className="caixa">
          <input type="hidden" name="slug" value={slug} />
          <label htmlFor="pin">PIN do painel</label>
          <input id="pin" name="pin" type="password" inputMode="numeric" autoComplete="off" required />
          {erro && <p className="aviso erro">PIN incorreto.</p>}
          <button type="submit">Entrar</button>
        </form>
      </main>
    );
  }

  const trintaDias = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const [{ count: clientes }, { count: voltaram }, { count: carimbos30 }, { count: resgates }, { data: ultimos }] =
    await Promise.all([
      db().from("cartoes").select("id", { count: "exact", head: true }).eq("loja_id", loja.id),
      db().from("cartoes").select("id", { count: "exact", head: true }).eq("loja_id", loja.id).or("carimbos.gte.2,premios_resgatados.gte.1"),
      db().from("eventos").select("id", { count: "exact", head: true }).eq("loja_id", loja.id).eq("tipo", "carimbo").gte("criado_em", trintaDias),
      db().from("eventos").select("id", { count: "exact", head: true }).eq("loja_id", loja.id).eq("tipo", "resgate"),
      db()
        .from("eventos")
        .select("tipo, criado_em, cartoes(nome)")
        .eq("loja_id", loja.id)
        .order("criado_em", { ascending: false })
        .limit(20),
    ]);

  const totalClientes = clientes ?? 0;
  const taxaRetorno = totalClientes ? Math.round(((voltaram ?? 0) / totalClientes) * 100) : 0;
  const linkAdesao = `${appUrl()}/l/${loja.slug}`;
  const qrAdesao = await QRCode.toString(linkAdesao, { type: "svg", margin: 1 });

  return (
    <main>
      <h1>{loja.nome}</h1>
      <p className="suave">Painel do piloto</p>

      <h2>Números</h2>
      <div className="numeros">
        <div className="numero"><strong>{totalClientes}</strong>clientes cadastrados</div>
        <div className="numero"><strong>{taxaRetorno}%</strong>voltaram (2+ visitas)</div>
        <div className="numero"><strong>{carimbos30 ?? 0}</strong>carimbos em 30 dias</div>
        <div className="numero"><strong>{resgates ?? 0}</strong>prêmios entregues</div>
      </div>

      <h2>Últimos movimentos</h2>
      <div className="caixa">
        {ultimos && ultimos.length ? (
          <table>
            <tbody>
              {ultimos.map((e, i) => {
                const cartao = e.cartoes as unknown as { nome: string } | null;
                return (
                  <tr key={i}>
                    <td>{new Date(e.criado_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</td>
                    <td>{cartao?.nome ?? "-"}</td>
                    <td>{e.tipo === "resgate" ? "Prêmio" : "Carimbo"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="suave">Nenhum movimento ainda.</p>
        )}
      </div>

      <h2>QR de cadastro pro balcão</h2>
      <div className="caixa">
        <div className="qr" dangerouslySetInnerHTML={{ __html: qrAdesao }} />
        <p className="suave" style={{ textAlign: "center", wordBreak: "break-all" }}>{linkAdesao}</p>
        <p className="suave">Grave este mesmo link na etiqueta NFC pelo app NFC Tools (registro do tipo URL).</p>
      </div>

      {walletAtiva() && (
        <form action={sincronizar} className="caixa">
          <input type="hidden" name="slug" value={slug} />
          <p className="suave">Mudou nome, cor, logo ou localização da loja? Atualize o modelo do cartão na Google Wallet.</p>
          {wallet === "ok" && <p className="aviso ok">Cartão da Google Wallet atualizado.</p>}
          {wallet === "erro" && <p className="aviso erro">A Google recusou a atualização. Veja os logs na Vercel.</p>}
          <button type="submit" className="secundario">Atualizar cartão na Google Wallet</button>
        </form>
      )}
    </main>
  );
}
