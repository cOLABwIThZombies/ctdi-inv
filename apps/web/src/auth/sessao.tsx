import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ErroApi, requisicao } from "../api/cliente";

const CHAVE = "ctdi.token";

type Usuario = { id: string; nome: string; papel: "OPERADOR" | "ADMIN" };

type Sessao = {
  token: string | null;
  usuario: Usuario | null;
  carregando: boolean;
  entrar: (email: string, senha: string) => Promise<void>;
  sair: () => void;
};

const Contexto = createContext<Sessao | null>(null);

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(CHAVE));
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  // Ao abrir, valida o token guardado. Token expirado no armazenamento
  // local é o que mais gera "está logado mas nada funciona".
  useEffect(() => {
    if (!token) {
      setCarregando(false);
      return;
    }
    requisicao<Usuario>("/auth/eu", { token })
      .then(setUsuario)
      .catch(() => {
        localStorage.removeItem(CHAVE);
        setToken(null);
        setUsuario(null);
      })
      .finally(() => setCarregando(false));
  }, [token]);

  async function entrar(email: string, senha: string) {
    const r = await requisicao<{ token: string; usuario: Usuario }>("/auth/login", {
      metodo: "POST",
      corpo: { email, senha },
    });
    localStorage.setItem(CHAVE, r.token);
    setToken(r.token);
    setUsuario(r.usuario);
  }

  function sair() {
    localStorage.removeItem(CHAVE);
    setToken(null);
    setUsuario(null);
  }

  return (
    <Contexto.Provider value={{ token, usuario, carregando, entrar, sair }}>
      {children}
    </Contexto.Provider>
  );
}

export function useSessao() {
  const s = useContext(Contexto);
  if (!s) throw new Error("useSessao precisa estar dentro de ProvedorSessao");
  return s;
}

/** Encerra a sessão quando a API responder que o token não vale mais. */
export function useTrataExpiracao() {
  const { sair } = useSessao();
  return (erro: unknown) => {
    if (erro instanceof ErroApi && erro.status === 401) sair();
  };
}
