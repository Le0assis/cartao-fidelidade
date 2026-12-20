// Interruptor que envia o formulário em volta dele
export function Interruptor({ ligado, rotulo }: { ligado: boolean; rotulo: string }) {
  return <button type="submit" className="switch" role="switch" aria-checked={ligado} aria-label={rotulo} />;
}
