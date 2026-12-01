/**
 * Em desenvolvimento, "/api" é interceptado pelo Vite e repassado à API.
 * Em produção, VITE_API_URL aponta para o endereço real da API — e é
 * lido na hora do build, não em tempo de execução.
 */
const BASE = import.meta.env.VITE_API_URL ?? "/api";

/**
 * Disparado quando uma consulta volta 401: o token venceu ou foi
 * recusado. A sessão escuta e manda para o login.
 *
 * Vale só para GET. Num POST, 401 pode ser "senha incorreta" ao
 * confirmar uma ação, e isso não pode derrubar a sessão de ninguém.
 */
export const SESSAO_EXPIRADA = "ctdi:sessao-expirada";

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

  const metodo = opcoes.metodo ?? "GET";

  let resposta: Response;
  try {
    resposta = await fetch(BASE + caminho, {
      method: metodo,
      headers: cabecalhos,
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
    });
  } catch {
    throw new ErroApi(0, null, "Servidor fora do ar. Confira se a API está rodando.");
  }

  const texto = await resposta.text();
  let dados: any = null;
  try {
    dados = texto ? JSON.parse(texto) : null;
  } catch {
    // Resposta que não é JSON (página de erro de um proxy, por exemplo).
    dados = null;
  }

  if (!resposta.ok) {
    if (resposta.status === 401 && opcoes.token && metodo === "GET") {
      window.dispatchEvent(new Event(SESSAO_EXPIRADA));
    }
    throw new ErroApi(resposta.status, dados, mensagemDe(dados, resposta.status));
  }
  return dados as T;
}

/**
 * Baixa um arquivo da API.
 *
 * Não dá para usar um link comum: a rota exige o cabeçalho de
 * autorização, e um link não manda cabeçalho. Então buscamos o
 * conteúdo e criamos o download na memória do navegador.
 */
export async function baixarArquivo(
  caminho: string,
  nomeArquivo: string,
  token: string | null
): Promise<void> {
  const resposta = await fetch(BASE + caminho, {
    headers: token ? { Authorization: "Bearer " + token } : {},
  });

  if (!resposta.ok) {
    const texto = await resposta.text();
    let corpo: any = null;
    try {
      corpo = texto ? JSON.parse(texto) : null;
    } catch {
      corpo = null;
    }
    throw new ErroApi(resposta.status, corpo, mensagemDe(corpo, resposta.status));
  }

  const conteudo = await resposta.blob();
  const url = URL.createObjectURL(conteudo);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
