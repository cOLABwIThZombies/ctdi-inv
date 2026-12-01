import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ErroApi, SESSAO_EXPIRADA, requisicao } from "../api/cliente";

const CHAVE = "ctdi.token";

type Usuario = { id: string; nome: string; papel: "OPERADOR" | "ADMIN" };

type Sessao = {
  token: string | null;
  usuario: Usuario | null;
  entrar: (email: string, senha: string) => Promise<void>;
  sair: () => void;
};

const Contexto = createContext<Sessao | null>(null);

/**
 * Lê quem está logado direto do token, sem ir ao servidor.
 *
 * O token traz nome, perfil e validade. Ler isso localmente permite abrir
 * o painel no mesmo instante, em vez de mostrar "Abrindo…" enquanto a API
 * responde. A conferência de verdade continua sendo do servidor, que
 * recusa qualquer chamada com token inválido.
 */
function lerToken(token: string): Usuario | null {
  try {
    const parte = token.split(".")[1];
    const binario = atob(parte.replace(/-/g, "+").replace(/_/g, "/"));
    const texto = new TextDecoder().decode(
      Uint8Array.from(binario, (c) => c.charCodeAt(0))
    );
    const dados = JSON.parse(texto);
    if (!dados?.sub || !dados?.papel) return null;
    if (typeof dados.exp === "number" && dados.exp * 1000 <= Date.now()) return null;
    return { id: dados.sub, nome: dados.nome ?? "", papel: dados.papel };
  } catch {
    return null;
  }
}

function sessaoGuardada(): { token: string | null; usuario: Usuario | null } {
  const token = localStorage.getItem(CHAVE);
  if (!token) return { token: null, usuario: null };
  const usuario = lerToken(token);
  if (!usuario) {
    // Vencido ou ilegível: melhor ir direto para o login do que abrir
    // um painel em que nada funciona.
    localStorage.removeItem(CHAVE);
    return { token: null, usuario: null };
  }
  return { token, usuario };
}

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const fila = useQueryClient();
  const [inicial] = useState(sessaoGuardada);
  const [token, setToken] = useState<string | null>(inicial.token);
  const [usuario, setUsuario] = useState<Usuario | null>(inicial.usuario);
  const acabouDeEntrar = useRef<string | null>(null);

  const sair = useCallback(() => {
    localStorage.removeItem(CHAVE);
    setToken(null);
    setUsuario(null);
    // O próximo a entrar neste aparelho não pode ver dado do anterior.
    fila.clear();
  }, [fila]);

  // Confirma o token guardado em segundo plano. Só a recusa explícita do
  // servidor (401) encerra a sessão: API fora do ar não desloga ninguém.
  useEffect(() => {
    if (!token || token === acabouDeEntrar.current) return;
    let vivo = true;
    requisicao<Usuario>("/auth/eu", { token })
      .then((u) => {
        if (vivo) setUsuario({ id: u.id, nome: u.nome, papel: u.papel });
      })
      .catch((e) => {
        if (vivo && e instanceof ErroApi && e.status === 401) sair();
      });
    return () => {
      vivo = false;
    };
  }, [token, sair]);

  // Qualquer consulta que receba 401 avisa por aqui.
  useEffect(() => {
    window.addEventListener(SESSAO_EXPIRADA, sair);
    return () => window.removeEventListener(SESSAO_EXPIRADA, sair);
  }, [sair]);

  const entrar = useCallback(async (email: string, senha: string) => {
    const r = await requisicao<{ token: string; usuario: Usuario }>("/auth/login", {
      metodo: "POST",
      corpo: { email, senha },
    });
    localStorage.setItem(CHAVE, r.token);
    acabouDeEntrar.current = r.token;
    setToken(r.token);
    setUsuario(r.usuario);
  }, []);

  const valor = useMemo(
    () => ({ token, usuario, entrar, sair }),
    [token, usuario, entrar, sair]
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao() {
  const s = useContext(Contexto);
  if (!s) throw new Error("useSessao precisa estar dentro de ProvedorSessao");
  return s;
}
