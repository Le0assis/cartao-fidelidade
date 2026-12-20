// Ícones desenhados com o mesmo traço (1.75), usados em todas as telas.
export const ICONES = {
  inicio: "M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5",
  clientes: "M9 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .8 3.2 2.6 3.6 5.2",
  presente: "M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C10 4 6.5 4 7 6.5S12 8 12 8Zm0 0c2-4 5.5-4 5-1.5S12 8 12 8Z",
  cartao: "M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C10 4 6.5 4 7 6.5S12 8 12 8Zm0 0c2-4 5.5-4 5-1.5S12 8 12 8Z",
  avisos: "M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 20.5a2.2 2.2 0 0 0 4 0",
  equipe: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8M4 21c1-4 4.2-6.5 8-6.5s7 2.5 8 6.5",
  busca: "M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13M16 16l4.5 4.5",
  seta: "M5 12h14M13 6l6 6-6 6",
  alerta: "M12 3 2 20h20ZM12 10v4.5M12 17.2v.3",
  caixa: "M3 4h18v12H3zM8 20h8M12 16v4",
  sair: "M14 4H5v16h9M10 12h11M17 8l4 4-4 4",
  lua: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z",
  sol: "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  compartilhar: "M12 3v12M7 8l5-5 5 5M5 13v7h14v-7",
  whats: "M4 20l1.3-4A8 8 0 1 1 8 19Z",
  copiar: "M8 8h12v12H8zM16 8V4H4v12h4",
  carteira: "M3 6h18v14H3zM3 10h18M16 15h2",
  ok: "m5 12.5 4.5 4.5L19 7",
  qr: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3z",
  mais: "M12 5v14M5 12h14",
  fechar: "M6 6l12 12M18 6 6 18",
  regras: "M3 7h18v10H3zM3 11h18",
  boasvindas: "M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z",
  aniversario: "M4 21h16v-9H4zM12 12V8M12 8a2 2 0 0 1-2-2c0-1.5 2-3 2-3s2 1.5 2 3a2 2 0 0 1-2 2",
  sumidos: "M12 8v4l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18",
  indicacao: "M16 11a4 4 0 1 0-8 0M3 21v-1a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v1M19 4v6M16 7h6",
  horarios: "M8 2v4M16 2v4M3 9h18M4 5h16v16H4z",
  fraude: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z",
  privacidade: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
  cadeado: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
  dinheiro: "M3 6h18v12H3zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6M6 9v.01M18 15v.01",
  loja: "M4 9h16l-1-5H5zM5 9v11h14V9M9 20v-6h6v6",
  editar: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  instagram: "M4 4h16v16H4zM12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7M17 7v.01",
  site: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M3 12h18M12 3c2.5 2.7 3.5 5.7 3.5 9s-1 6.3-3.5 9c-2.5-2.7-3.5-5.7-3.5-9s1-6.3 3.5-9",
};

export type NomeIcone = keyof typeof ICONES;

export default function Icone({ nome, tamanho }: { nome: NomeIcone; tamanho?: number }) {
  return (
    <svg className="icone" viewBox="0 0 24 24" aria-hidden="true" style={tamanho ? { width: tamanho, height: tamanho } : undefined}>
      <path d={ICONES[nome]} />
    </svg>
  );
}
