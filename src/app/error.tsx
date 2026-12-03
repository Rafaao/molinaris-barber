'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="auth"><div className="card"><h1>Algo deu errado</h1><p className="muted">Não foi possível carregar esta tela.</p><button className="btn gold" onClick={reset}>Tentar novamente</button></div></main>;
}
