import { useEffect, useRef, useState } from "react";

export type Mira = "estreita" | "larga";

/**
 * Envolve a biblioteca html5-qrcode.
 *
 * A mira estreita existe porque etiqueta de fabricante tem vários
 * códigos de barras empilhados. A biblioteca só decodifica o que está
 * dentro da janela, então estreitar a janela é o que permite ao
 * operador escolher qual código quer ler, apontando.
 */
export function Leitor({
  ligado,
  mira = "larga",
  aoLer,
  aoFalhar,
}: {
  ligado: boolean;
  mira?: Mira;
  aoLer: (texto: string, formato: string) => void;
  aoFalhar: (mensagem: string) => void;
}) {
  const instancia = useRef<any>(null);
  const [iniciando, setIniciando] = useState(false);
  const callbackAtual = useRef(aoLer);
  callbackAtual.current = aoLer;

  // A biblioteca de leitura é o maior arquivo do sistema. Ela já começa a
  // descer quando a tela de bipar abre, para "Ligar câmera" responder
  // na hora — e só aqui, para não pesar em quem nunca usa a câmera.
  useEffect(() => {
    const id = window.setTimeout(() => {
      import("html5-qrcode").catch(() => {});
    }, 300);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    let cancelado = false;

    async function ligar() {
      setIniciando(true);
      try {
        const mod = await import("html5-qrcode");
        if (cancelado) return;

        const leitor = new mod.Html5Qrcode("leitor", {
          formatsToSupport: [
            mod.Html5QrcodeSupportedFormats.CODE_128,
            mod.Html5QrcodeSupportedFormats.CODE_39,
            mod.Html5QrcodeSupportedFormats.EAN_13,
            mod.Html5QrcodeSupportedFormats.EAN_8,
            mod.Html5QrcodeSupportedFormats.ITF,
            mod.Html5QrcodeSupportedFormats.CODABAR,
            mod.Html5QrcodeSupportedFormats.DATA_MATRIX,
            mod.Html5QrcodeSupportedFormats.QR_CODE,
          ],
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
          verbose: false,
        });

        instancia.current = leitor;

        await leitor.start(
          { facingMode: "environment" },
          {
            fps: 12,
            qrbox: (largura: number, altura: number) =>
              mira === "estreita"
                ? {
                    // Faixa baixa: pega um código de barras por vez,
                    // ignorando os vizinhos da mesma etiqueta.
                    width: Math.floor(Math.min(largura * 0.8, 330)),
                    height: Math.floor(Math.min(altura * 0.22, 78)),
                  }
                : {
                    width: Math.floor(Math.min(largura * 0.92, 420)),
                    height: Math.floor(Math.min(altura * 0.5, 180)),
                  },
          },
          (texto: string, resultado: any) => {
            const formato = resultado?.result?.format?.formatName ?? "";
            callbackAtual.current(String(texto).trim(), formato);
          },
          () => {}
        );
      } catch {
        if (!cancelado) {
          aoFalhar(
            "Não consegui abrir a câmera. Verifique a permissão do navegador, " +
              "ou use a digitação abaixo."
          );
        }
      } finally {
        if (!cancelado) setIniciando(false);
      }
    }

    async function desligar() {
      const leitor = instancia.current;
      instancia.current = null;
      if (!leitor) return;
      try {
        await leitor.stop();
        leitor.clear();
      } catch {
        // Parar uma câmera que já parou não é problema.
      }
    }

    if (ligado) ligar();
    else desligar();

    return () => {
      cancelado = true;
      desligar();
    };
    // A mira entra nas dependências: mudar a janela exige reiniciar.
  }, [ligado, mira]);

  return (
    <div className="camera" style={{ display: ligado ? "block" : "none" }}>
      <div id="leitor" />
      {iniciando && (
        <p className="abrindo">
          <span className="girando" /> Abrindo a câmera…
        </p>
      )}
    </div>
  );
}
