import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ROTULO_PAPEL, type Papel, type UsuarioPublico } from "@ctdi/shared/web";
import { requisicao } from "../api/cliente";
import { useSessao } from "../auth/sessao";
import { Avatar } from "../componentes/Avatar";
import "../conta.css";

export function Conta() {
  const { token, usuario } = useSessao();
  const ehAdmin = usuario?.papel === "ADMIN";

  return (
    <div className="pagina media conta">
      <div className="cabecalho-pagina">
        <div>
          <h1>{ehAdmin ? "Usuários e conta" : "Minha conta"}</h1>
          <p>
            {ehAdmin
              ? "Troque sua senha e gerencie quem tem acesso ao sistema."
              : "Troque sua senha de acesso."}
          </p>
        </div>
      </div>

      <MinhaSenha token={token} />
      {ehAdmin && <Usuarios token={token} meuId={usuario?.id ?? ""} />}
      {!ehAdmin && (
        <p className="nota">Para criar ou desativar usuários, peça a um administrador.</p>
      )}
    </div>
  );
}

/* ---------------------------------------------------------
   Minha senha
   --------------------------------------------------------- */

function MinhaSenha({ token }: { token: string | null }) {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [repetida, setRepetida] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pronto, setPronto] = useState(false);

  const trocar = useMutation({
    mutationFn: () =>
      requisicao("/auth/trocar-senha", {
        metodo: "POST",
        token,
        corpo: { senhaAtual: atual, novaSenha: nova },
      }),
    onSuccess: () => {
      setErro(null);
      setPronto(true);
      setAtual("");
      setNova("");
      setRepetida("");
    },
    onError: (e: any) => {
      setPronto(false);
      setErro(e.message);
    },
  });

  // Conferir a digitação aqui evita descobrir o erro de digitação
  // depois de já ter sido gravado.
  const divergem = nova !== "" && repetida !== "" && nova !== repetida;
  const pode = atual !== "" && nova.length >= 8 && !divergem && !trocar.isPending;

  return (
    <section className="cartao secao-conta">
      <span className="sobretitulo">Minha senha</span>
      <h2>Trocar senha</h2>

      <label className="rotulo" htmlFor="s-atual">Senha atual</label>
      <input
        id="s-atual"
        className="campo"
        type="password"
        autoComplete="current-password"
        value={atual}
        onChange={(e) => setAtual(e.target.value)}
      />

      <div className="linha-campos">
        <div>
          <label className="rotulo" htmlFor="s-nova">Nova senha</label>
          <input
            id="s-nova"
            className="campo"
            type="password"
            autoComplete="new-password"
            value={nova}
            onChange={(e) => setNova(e.target.value)}
          />
        </div>
        <div>
          <label className="rotulo" htmlFor="s-rep">Repita a nova senha</label>
          <input
            id="s-rep"
            className="campo"
            type="password"
            autoComplete="new-password"
            value={repetida}
            onChange={(e) => setRepetida(e.target.value)}
          />
        </div>
      </div>

      {nova !== "" && nova.length < 8 && (
        <p className="dica-campo">Mínimo de 8 caracteres.</p>
      )}
      {divergem && <div className="erro">As duas senhas não são iguais.</div>}
      {erro && <div className="erro" role="alert">{erro}</div>}
      {pronto && <div className="aviso-bom" role="status">Senha alterada.</div>}

      <div className="acoes-secao">
        <button className="botao principal" disabled={!pode} onClick={() => trocar.mutate()}>
          {trocar.isPending ? "Salvando…" : "Trocar senha"}
        </button>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------
   Usuários (somente administrador)
   --------------------------------------------------------- */

function Usuarios({ token, meuId }: { token: string | null; meuId: string }) {
  const fila = useQueryClient();
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [papel, setPapel] = useState<Papel>("OPERADOR");
  const [erro, setErro] = useState<string | null>(null);
  const [recado, setRecado] = useState<string | null>(null);

  const lista = useQuery({
    queryKey: ["usuarios"],
    queryFn: () => requisicao<UsuarioPublico[]>("/auth/usuarios", { token }),
  });

  function atualizar() {
    fila.invalidateQueries({ queryKey: ["usuarios"] });
  }

  const criar = useMutation({
    mutationFn: () =>
      requisicao<UsuarioPublico>("/auth/usuarios", {
        metodo: "POST",
        token,
        corpo: { nome, email, senha, papel },
      }),
    onSuccess: (u) => {
      setErro(null);
      setRecado(
        "Usuário criado. Avise " + u.nome + " para trocar a senha no primeiro acesso."
      );
      setNome("");
      setEmail("");
      setSenha("");
      setPapel("OPERADOR");
      atualizar();
    },
    onError: (e: any) => {
      setRecado(null);
      setErro(e.message);
    },
  });

  const desativar = useMutation({
    mutationFn: (id: string) =>
      requisicao("/auth/usuarios/" + id, { metodo: "DELETE", token }),
    onSuccess: atualizar,
    onError: (e: any) => setErro(e.message),
  });

  const reativar = useMutation({
    mutationFn: (id: string) =>
      requisicao("/auth/usuarios/" + id + "/reativar", { metodo: "POST", token }),
    onSuccess: atualizar,
    onError: (e: any) => setErro(e.message),
  });

  const redefinir = useMutation({
    mutationFn: ({ id, nova }: { id: string; nova: string }) =>
      requisicao("/auth/usuarios/" + id + "/senha", {
        metodo: "POST",
        token,
        corpo: { novaSenha: nova },
      }),
    onSuccess: () => {
      setErro(null);
      setRecado("Senha redefinida. Passe a nova senha à pessoa.");
    },
    onError: (e: any) => setErro(e.message),
  });

  const podeCriar =
    nome.trim().length >= 2 && email.includes("@") && senha.length >= 8 && !criar.isPending;

  const ativos = (lista.data ?? []).filter((u) => u.ativo).length;

  return (
    <>
      <section className="cartao secao-conta">
        <span className="sobretitulo">Administração</span>
        <h2>Novo usuário</h2>

        <div className="linha-campos">
          <div>
            <label className="rotulo" htmlFor="u-nome">Nome</label>
            <input
              id="u-nome"
              className="campo"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome de quem vai bipar"
            />
          </div>
          <div>
            <label className="rotulo" htmlFor="u-email">E-mail</label>
            <input
              id="u-email"
              className="campo"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="pessoa@ctdi.local"
            />
          </div>
        </div>

        <div className="linha-campos">
          <div>
            <label className="rotulo" htmlFor="u-senha">Senha provisória</label>
            <input
              id="u-senha"
              className="campo"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="mínimo 8 caracteres"
              autoComplete="off"
            />
          </div>
          <div>
            <label className="rotulo" htmlFor="u-papel">Perfil</label>
            <select
              id="u-papel"
              className="campo"
              value={papel}
              onChange={(e) => setPapel(e.target.value as Papel)}
            >
              <option value="OPERADOR">Operador — bipa e edita ativos</option>
              <option value="ADMIN">Administrador — também gerencia usuários</option>
            </select>
          </div>
        </div>

        {erro && <div className="erro" role="alert">{erro}</div>}
        {recado && <div className="aviso-bom" role="status">{recado}</div>}

        <div className="acoes-secao">
          <button className="botao principal" disabled={!podeCriar} onClick={() => criar.mutate()}>
            {criar.isPending ? "Criando…" : "Criar usuário"}
          </button>
        </div>
      </section>

      <section className="cartao secao-conta">
        <span className="sobretitulo">Equipe</span>
        <h2>
          {lista.data
            ? ativos + (ativos === 1 ? " usuário ativo" : " usuários ativos")
            : "Usuários"}
        </h2>

        {lista.isPending && (
          <div className="pilha" style={{ marginTop: 14 }}>
            <span className="esqueleto" style={{ height: 40 }} />
            <span className="esqueleto" style={{ height: 40 }} />
          </div>
        )}
        {lista.isError && <div className="erro">{(lista.error as Error).message}</div>}

        <div className="lista-pessoas">
          {(lista.data ?? []).map((u) => (
            <div className={"usuario-linha" + (u.ativo ? "" : " inativo")} key={u.id}>
              <Avatar nome={u.nome} claro={u.papel !== "ADMIN"} />
              <div className="dados">
                <b>{u.nome}{u.id === meuId ? " (você)" : ""}</b>
                <span>{u.email}{u.ativo ? "" : " · desativado"}</span>
              </div>

              <span className={"selo " + u.papel}>{ROTULO_PAPEL[u.papel]}</span>

              <div className="acoes-linha">
                <button
                  className="botao discreto sm"
                  onClick={() => {
                    const nova = prompt("Nova senha para " + u.nome + " (mínimo 8 caracteres):");
                    if (nova && nova.length >= 8) redefinir.mutate({ id: u.id, nova });
                    else if (nova) alert("Senha curta demais.");
                  }}
                >
                  Redefinir senha
                </button>

                {u.ativo ? (
                  <button
                    className="botao perigo sm"
                    disabled={u.id === meuId}
                    title={u.id === meuId ? "Você não pode desativar a si mesmo" : ""}
                    onClick={() => {
                      if (confirm("Desativar " + u.nome + "? O histórico dela é preservado.")) {
                        desativar.mutate(u.id);
                      }
                    }}
                  >
                    Desativar
                  </button>
                ) : (
                  <button className="botao sm" onClick={() => reativar.mutate(u.id)}>
                    Reativar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
