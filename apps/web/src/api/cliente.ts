export class ErroApi extends Error {
  constructor(
    public status: number,
    public corpo: any,
    mensagem: string
  ) {
    super(mensagem);
  }
}

function mensagemDe(corpo: any, status: number): string {
  if (!corpo) return "Falha na comunicação com o servidor";
  // Erro do nosso ZodPipe: traz o campo que reprovou.
  if (corpo.erros?.length) {
    return corpo.erros.map((e: any) => e.campo + ": " + e.erro).join("; ");
  }
  if (typeof corpo.mensagem === "string") return corpo.mensagem;
  if (Array.isArray(corpo.message)) return corpo.message.join("; ");
  if (typeof corpo.message === "string") return corpo.message;
  return "Erro " + status;
}

export async function requisicao<T>(
  caminho: string,
  opcoes: { metodo?: string; corpo?: unknown; token?: string | null } = {}
): Promise<T> {
  const cabecalhos: Record<string, string> = {};
  if (opcoes.corpo !== undefined) cabecalhos["Content-Type"] = "application/json";
  if (opcoes.token) cabecalhos["Authorization"] = "Bearer " + opcoes.token;

  let resposta: Response;
  try {
    resposta = await fetch("/api" + caminho, {
      method: opcoes.metodo ?? "GET",
      headers: cabecalhos,
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
    });
  } catch {
    throw new ErroApi(0, null, "Servidor fora do ar. Confira se a API está rodando.");
  }

  const texto = await resposta.text();
  const dados = texto ? JSON.parse(texto) : null;

  if (!resposta.ok) {
    throw new ErroApi(resposta.status, dados, mensagemDe(dados, resposta.status));
  }
  return dados as T;
}
