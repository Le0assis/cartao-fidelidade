export const ICONES = {
  inicio: "M3 12l9-8 9 8M5 10v10h14V10",
  clientes: "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8",
  cartao: "M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7a3 3 0 1 1 3-3c0 2-3 3-3 3s-3-1-3-3a3 3 0 1 1 3 3",
  avisos: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0",
  equipe: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
  regras: "M3 7h18v10H3zM3 11h18",
  boasvindas: "M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z",
  aniversario: "M4 21h16v-9H4zM12 12V8M12 8a2 2 0 0 1-2-2c0-1.5 2-3 2-3s2 1.5 2 3a2 2 0 0 1-2 2",
  sumidos: "M12 8v4l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18",
  indicacao: "M16 11a4 4 0 1 0-8 0M3 21v-1a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v1M19 4v6M16 7h6",
  horarios: "M8 2v4M16 2v4M3 9h18M4 5h16v16H4z",
  fraude: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z",
  privacidade: "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4",
  sair: "M9 21H5V3h4M16 17l5-5-5-5M21 12H9",
  caixa: "M4 4h16v12H4zM8 20h8M12 16v4",
};

export default function Icone({ nome }: { nome: keyof typeof ICONES }) {
  return (
    <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONES[nome]} />
    </svg>
  );
}
