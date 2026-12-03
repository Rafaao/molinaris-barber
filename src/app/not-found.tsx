import Link from 'next/link';
import { Logo } from '@/components/ui';

export default function NotFound() {
  return <main className="auth"><div className="card"><Logo crown /><h1>Página não encontrada</h1><p className="muted">O endereço não existe ou você não tem acesso a ele.</p><Link className="btn gold" href="/">Voltar ao início</Link></div></main>;
}
