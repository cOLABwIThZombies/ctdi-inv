let contexto: AudioContext | null = null;

/**
 * Bipe e vibração.
 *
 * No estoque a pessoa não está olhando a tela no instante da leitura:
 * ela está mirando a etiqueta. O retorno precisa entrar pelo ouvido e
 * pela mão, não só pelos olhos.
 */
export function retorno(sucesso: boolean) {
  try {
    contexto = contexto ?? new AudioContext();
    const osc = contexto.createOscillator();
    const ganho = contexto.createGain();
    osc.type = "square";
    osc.frequency.value = sucesso ? 950 : 200;
    ganho.gain.value = 0.05;
    osc.connect(ganho);
    ganho.connect(contexto.destination);
    osc.start();
    osc.stop(contexto.currentTime + (sucesso ? 0.09 : 0.25));
  } catch {
    // Navegador sem áudio liberado: a vibração e o clarão seguram.
  }

  try {
    navigator.vibrate?.(sucesso ? 40 : [60, 50, 60]);
  } catch {
    // iOS não vibra pela web. Previsto.
  }

  const clarao = document.getElementById("clarao");
  if (clarao) {
    clarao.style.background = sucesso ? "var(--ceu)" : "var(--perigo)";
    clarao.classList.remove("acende");
    void clarao.offsetWidth;
    clarao.classList.add("acende");
  }
}
