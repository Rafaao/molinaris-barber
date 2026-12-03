import Link from 'next/link';
export default function SemAcesso() {
  return <main className="main"><div className="card" style={{ marginTop: 80, maxWidth: 520 }}><h1>Acesso não permitido</h1><p className="muted" style={{ margin: '10px 0 16px' }}>Seu perfil não tem permissão para esta área. Fale com o administrador.</p><Link className="btn" href="/painel">Voltar</Link></div></main>;
}
