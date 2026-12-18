// Modelo de política de privacidade para o piloto. Revise antes de usar com clientes reais.
import { buscarLoja } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Privacidade({ searchParams }: { searchParams: Promise<{ loja?: string }> }) {
  const { loja: slug } = await searchParams;
  const loja = slug ? await buscarLoja(slug) : null;
  const nome = loja?.nome ?? "a loja";
  const cfg = loja?.config.privacidade;
  return (
    <main className="pagina">
      <div>
        <h1>Política de privacidade</h1>
        <p className="suave">Programa de fidelidade{loja ? ` · ${loja.nome}` : ""}</p>
      </div>
      <div className="painel pilha">
        <h2>O que guardamos</h2>
        <p>
          Seu nome, seu celular{cfg?.pedirAniversario !== false ? ", o dia e o mês do seu aniversário (se você informar)" : ""}, a quantidade de carimbos, os
          presentes e a data e o valor de cada compra registrada no programa.
        </p>
        {cfg?.pedirCpf !== false && (
          <p>
            Seu CPF não é guardado: guardamos só um código gerado a partir dele (hash), que serve pra garantir um cartão por pessoa. Nem {nome} nem ninguém consegue ver o
            seu CPF.
          </p>
        )}
        <h2>Para que usamos</h2>
        <p>
          Só para controlar o seu cartão fidelidade em {nome} e mandar avisos do programa (presente de aniversário, prêmio liberado, promoções). Não vendemos nem
          compartilhamos seus dados com terceiros para publicidade.
        </p>
        <h2>Carteira do celular</h2>
        <p>Se você salvar o cartão na Google Wallet, o cartão fica guardado na sua conta Google, conforme as regras do Google.</p>
        <h2>Por quanto tempo</h2>
        <p>Enquanto você participar do programa. Cartões que nunca concluíram o cadastro são apagados depois de 7 dias.</p>
        <h2>Seus direitos</h2>
        <p>Você pode pedir para ver, corrigir ou apagar seus dados a qualquer momento, falando com a loja ou pelo contato abaixo.</p>
        <h2>Contato</h2>
        <p>{loja?.email_contato || "[preencha com o e-mail de contato do responsável]"}</p>
      </div>
    </main>
  );
}
