import { seedDemo, clearDemo } from '../src/lib/services/demo.ts';

if (process.argv.includes('--limpar')) {
  const { kept } = clearDemo();
  console.log('Dados de demonstração removidos.' + (kept ? ` ${kept} cadastro(s) em uso foram apenas desativados.` : ''));
} else {
  seedDemo();
  console.log('Dados de DEMONSTRAÇÃO carregados. Remova com: npm run demo:limpar');
}
