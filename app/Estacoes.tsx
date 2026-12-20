// Linha de carimbos desenhada como linha de metrô: cada carimbo é uma estação
// e a última estação (amarela) é o prêmio.
export default function Estacoes({
  n,
  total,
  passo = 16,
  raio = 5,
  largura,
}: {
  n: number;
  total: number;
  passo?: number;
  raio?: number;
  largura?: number; // largura máxima: diminui o passo quando a cartela é grande
}) {
  const feitos = Math.max(0, Math.min(n, total));
  const p = largura && total > 1 ? Math.max(raio * 2 + 2, Math.min(passo, (largura - 2 * raio - 4) / (total - 1))) : passo;
  const x0 = raio + 2;
  const y = raio + 2;
  const W = Math.ceil((total - 1) * p + 2 * raio + 4);
  const H = 2 * raio + 4;
  return (
    <svg className="estacoes" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${feitos} de ${total} carimbos`}>
      <line className="trilho" x1={x0} y1={y} x2={x0 + (total - 1) * p} y2={y} strokeWidth={3} />
      {feitos > 1 && <line className="feito" x1={x0} y1={y} x2={x0 + (feitos - 1) * p} y2={y} strokeWidth={3} />}
      {Array.from({ length: total }, (_, i) => {
        const fim = i === total - 1;
        const on = i < feitos;
        return (
          <circle
            key={i}
            className={fim ? (on ? "fim-on" : "fim-off") : on ? "on" : "off"}
            cx={x0 + i * p}
            cy={y}
            r={fim ? raio : on ? raio - 1 : raio - 1.5}
            strokeWidth={on && !fim ? 0 : 2}
          />
        );
      })}
    </svg>
  );
}
