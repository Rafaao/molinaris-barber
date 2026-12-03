import type { Metadata, Viewport } from 'next';
import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/saira/500.css';
import '@fontsource/saira/600.css';
import '@fontsource/saira/700.css';
import '@fontsource/saira/800.css';
import '@fontsource/saira/900.css';
import '@fontsource/caveat/400.css';
import './globals.css';
import './public.css';

export const metadata: Metadata = { title: "Molinari's Barber", description: "Barbearia Molinari's Barber — agende seu horário." };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#09090a' };
export const dynamic = 'force-dynamic';

export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
