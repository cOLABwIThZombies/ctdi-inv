import { useEffect, useRef, useState } from "react";

/**
 * Área de assinatura à mão.
 *
 * Usa eventos de ponteiro, que cobrem dedo, caneta e mouse com o mesmo
 * código — e a maioria vai assinar com o dedo, no celular.
 */
export function Assinatura({
  aoMudar,
}: {
  aoMudar: (dataUrl: string | null) => void;
}) {
  const tela = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const [temTraco, setTemTraco] = useState(false);

  useEffect(() => {
    const c = tela.current;
    if (!c) return;

    // Ajusta a resolução ao tamanho real na tela, senão o traço sai
    // borrado em celular com tela de alta densidade.
    const escala = window.devicePixelRatio || 1;
    const largura = c.clientWidth;
    const altura = c.clientHeight;
    c.width = largura * escala;
    c.height = altura * escala;

    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(escala, escala);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0a2a40";
  }, []);

  function posicao(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = tela.current!;
    const r = c.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function comecar(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    const ctx = tela.current?.getContext("2d");
    if (!ctx) return;
    desenhando.current = true;
    tela.current?.setPointerCapture(e.pointerId);
    const p = posicao(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }

  function mover(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!desenhando.current) return;
    e.preventDefault();
    const ctx = tela.current?.getContext("2d");
    if (!ctx) return;
    const p = posicao(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (!temTraco) setTemTraco(true);
  }

  function terminar() {
    if (!desenhando.current) return;
    desenhando.current = false;
    const c = tela.current;
    if (c) aoMudar(c.toDataURL("image/png"));
  }

  function limpar() {
    const c = tela.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    setTemTraco(false);
    aoMudar(null);
  }

  return (
    <div>
      <canvas
        ref={tela}
        className="area-assinatura"
        onPointerDown={comecar}
        onPointerMove={mover}
        onPointerUp={terminar}
        onPointerLeave={terminar}
      />
      <div className="linha-assinatura">
        <span>{temTraco ? "Assinatura registrada" : "Assine com o dedo acima"}</span>
        <button className="botao discreto sm" onClick={limpar} disabled={!temTraco}>
          Limpar
        </button>
      </div>
    </div>
  );
}
