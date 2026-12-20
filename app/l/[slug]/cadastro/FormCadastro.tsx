"use client";

import Link from "next/link";
import { useActionState } from "react";
import Icone from "../../../Icone";
import { cadastrar, type EstadoCadastro } from "./acoes";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export default function FormCadastro({
  slug,
  loja,
  pedirCpf,
  pedirAniversario,
  carteira,
  indicacao,
}: {
  slug: string;
  loja: string;
  pedirCpf: boolean;
  pedirAniversario: boolean;
  carteira: boolean;
  indicacao: string | null;
}) {
  const [estado, acao, enviando] = useActionState<EstadoCadastro, FormData>(cadastrar, null);
  const v = estado?.valores ?? {};

  return (
    <form action={acao} className="pilha" key={estado?.vez ?? 0}>
      <input type="hidden" name="slug" value={slug} />
      {indicacao && <input type="hidden" name="ref" value={indicacao} />}
      <label className="campo">
        Nome
        <input className="entrada" name="nome" autoComplete="name" required maxLength={60} defaultValue={v.nome} />
      </label>
      <label className="campo">
        Celular com DDD
        <input className="entrada" name="telefone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="(11) 91234-5678" defaultValue={v.telefone} />
        <span className="ajuda">Só pra achar seu cartão se você trocar de celular.</span>
      </label>
      {pedirCpf && (
        <label className="campo">
          CPF
          <input className="entrada" name="cpf" inputMode="numeric" required placeholder="000.000.000-00" maxLength={14} />
          <span className="ajuda">Garante um cartão por pessoa. A loja não vê seu CPF.</span>
        </label>
      )}
      {pedirAniversario && (
        <div className="campo">
          <span>
            Aniversário <span className="opcional">(opcional, ganha presente)</span>
          </span>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 8 }}>
            <select className="entrada" name="dia" defaultValue={v.dia ?? ""} aria-label="Dia do aniversário">
              <option value="">Dia</option>
              {Array.from({ length: 31 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
            <select className="entrada" name="mes" defaultValue={v.mes ?? ""} aria-label="Mês do aniversário">
              <option value="">Mês</option>
              {MESES.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      <label className="check">
        <input type="checkbox" name="aceite" required />
        <span>
          Aceito que a {loja} guarde meus dados pro programa de fidelidade e me mande avisos. <Link href={`/privacidade?loja=${slug}`}>Privacidade</Link>
        </span>
      </label>
      {estado?.erro && (
        <p className="aviso aviso-erro" role="alert">
          {estado.erro}
        </p>
      )}
      {carteira ? (
        <>
          <button type="submit" name="destino" value="carteira" className="btn btn-primario btn-grande btn-bloco" disabled={enviando}>
            <Icone nome="carteira" />
            {enviando ? "Salvando…" : "Salvar e adicionar à carteira"}
          </button>
          <button type="submit" name="destino" value="cartao" className="btn btn-secundario btn-grande btn-bloco" disabled={enviando}>
            Salvar
          </button>
        </>
      ) : (
        <button type="submit" name="destino" value="cartao" className="btn btn-primario btn-grande btn-bloco" disabled={enviando}>
          {enviando ? "Salvando…" : "Salvar meu cartão"}
          {!enviando && <Icone nome="seta" />}
        </button>
      )}
    </form>
  );
}
