import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { useSessao } from "./auth/sessao";
import { Casca } from "./componentes/Casca";
import { Entrar } from "./telas/Entrar";
import { Ativos, Bipar, Conferencia, Conta, Responsaveis } from "./telas/carregar";

// A página de assinatura é aberta por gente de fora, quase sempre no
// celular: baixa só o que ela usa, sem o resto do painel.
const Assinar = lazy(() =>
  import("./telas/Assinar").then((m) => ({ default: m.Assinar }))
);

function Privado({ children }: { children: JSX.Element }) {
  const { usuario } = useSessao();
  if (!usuario) return <Entrar />;
  return children;
}

export function App() {
  return (
    <Routes>
      {/*
        Assinatura do termo fica FORA do login: quem recebe o link é a
        pessoa que assina, e ela não tem conta no sistema.
      */}
      <Route
        path="/assinar/:token"
        element={
          <Suspense fallback={<div className="carregando-tela"><span className="girando" /></div>}>
            <Assinar />
          </Suspense>
        }
      />

      <Route element={<Privado><Casca /></Privado>}>
        <Route index element={<Ativos />} />
        <Route path="bipar" element={<Bipar />} />
        <Route path="conferencia" element={<Conferencia />} />
        <Route path="responsaveis" element={<Responsaveis />} />
        <Route path="conta" element={<Conta />} />
        <Route path="*" element={<Ativos />} />
      </Route>
    </Routes>
  );
}
