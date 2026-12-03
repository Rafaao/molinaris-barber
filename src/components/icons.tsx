// Ícones preenchidos como nas imagens de referência. Os demais vêm do lucide.
// (As formas seguem o conjunto Material Icons, licença Apache 2.0.)
import { createElement, type SVGProps } from 'react';
import { Megaphone as LMegaphone, RefreshCw as LRefresh, Scissors as LScissors, ShoppingBag as LBag, type LucideIcon, type LucideProps } from 'lucide-react';

export * from 'lucide-react';

type P = SVGProps<SVGSVGElement> & { size?: number | string };
const filled = (d: string) => (function Icon({ size = 24, ...p }: P) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}><path d={d} fillRule="evenodd" /></svg>;
} as unknown as LucideIcon);
const thick = (C: React.ComponentType<LucideProps>, w: number) => (function Icon(p: LucideProps) { return createElement(C, { strokeWidth: w, ...p }); } as unknown as LucideIcon);

export const Home = filled('M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z');
export const Users = filled('M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z');
export const UserPlus = filled('M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z');
export const BarChart3 = filled('M3 12h4.5v9H3zM9.75 8h4.5v13h-4.5zM16.5 3H21v18h-4.5z');
export const ChartColumnBig = BarChart3;
export const CalendarDays = filled('M19 4h-1V2h-2v2H8V2H6v2H5c-1.100 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11zM7 11h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zM7 15h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z');
export const Gift = filled('M20 6h-2.18c.11-.31.18-.65.18-1 0-1.66-1.34-3-3-3-1.05 0-1.96.54-2.5 1.35l-.5.67-.5-.68C10.96 2.54 10.05 2 9 2 7.34 2 6 3.34 6 5c0 .35.07.69.18 1H4c-1.1 0-2 .9-2 2v11c0 1.100.9 2 2 2h16c1.100 0 2-.9 2-2V8c0-1.100-.9-2-2-2zm-5-2c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zM9 4c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm11 15H4v-2h16v2zm0-5H4V8h5.08L7 10.83 8.62 12 12 7.4l3.380 4.600L17 10.830 14.920 8H20v6z');
export const Settings = filled('M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z');
export const Trophy = filled('M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z');
export const Star = filled('M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z');
export const Heart = filled('M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54z');
export const CreditCard = filled('M20 4H4c-1.1 0-2 .9-2 2v12c0 1.100.9 2 2 2h16c1.100 0 2-.9 2-2V6c0-1.100-.9-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z');
export const CircleDollarSign = filled('M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1.41 16.09V20h-2.67v-1.93c-1.71-.36-3.16-1.46-3.27-3.4h1.96c.1 1.05.82 1.87 2.65 1.87 1.96 0 2.4-.98 2.4-1.59 0-.83-.44-1.61-2.67-2.14-2.48-.6-4.18-1.62-4.18-3.67 0-1.72 1.39-2.84 3.11-3.21V4h2.67v1.95c1.86.45 2.79 1.86 2.85 3.39H14.3c-.05-1.11-.64-1.87-2.22-1.87-1.5 0-2.4.68-2.4 1.64 0 .84.65 1.39 2.67 1.91s4.18 1.39 4.18 3.91c-.01 1.83-1.38 2.83-3.12 3.16z');
export const PiggyBank = filled('M8.200 2h7.600l-2 4h-3.600zM10 7h4c3.600 2.400 6.500 6.600 6.500 10.200 0 3.200-2.700 4.800-8.500 4.800s-8.500-1.600-8.500-4.800C3.500 13.600 6.400 9.400 10 7zm1.400 4v1.100c-1.100.2-1.900.9-1.9 1.900 0 1.400 1.200 1.900 2.500 2.200 1.100.3 1.4.5 1.4 1 0 .5-.5.8-1.3.8-.9 0-1.5-.4-1.600-1.100H9.300c.1 1.200.9 2 2.100 2.200V20h1.300v-.9c1.2-.2 2.100-.9 2.100-2 0-1.5-1.300-2-2.6-2.300-1.100-.3-1.300-.5-1.3-.9s.4-.8 1.1-.8c.8 0 1.200.4 1.3.9h1.200c-.1-1-.8-1.700-1.8-1.9V11z');
export const Cake = filled('M12 6c1.11 0 2-.9 2-2 0-.38-.1-.73-.29-1.03L12 0l-1.71 2.97c-.19.3-.29.65-.29 1.03 0 1.1.9 2 2 2zm4.6 9.99-1.07-1.07-1.08 1.07c-1.3 1.3-3.58 1.31-4.89 0l-1.07-1.07-1.09 1.07C6.75 16.64 5.88 17 4.96 17c-.73 0-1.4-.23-1.96-.61V21c0 .55.45 1 1 1h16c.55 0 1-.45 1-1v-4.61c-.56.38-1.23.61-1.96.61-.92 0-1.79-.36-2.44-1.01zM18 9h-5V7h-2v2H6c-1.66 0-3 1.34-3 3v1.54c0 1.08.88 1.96 1.96 1.96.52 0 1.02-.2 1.38-.57l2.14-2.13 2.13 2.13c.74.74 2.03.74 2.77 0l2.14-2.13 2.13 2.13c.37.37.86.57 1.38.57 1.08 0 1.96-.88 1.96-1.96V12c.01-1.66-1.33-3-2.99-3z');
export const Crown = filled('M2.500 7.500 7.500 11 12 3.500 16.500 11l5-3.500-2 10.500h-15zM4.500 19.500h15V22h-15z');
export const Store = filled('M4 4h16v2H4zm17 10v-2l-1-5H4l-1 5v2h1v6h10v-6h4v6h2v-6zm-9 4H6v-4h6z');
export const Scissors = thick(LScissors, 2.7);
export const RefreshCw = thick(LRefresh, 2.7);
export const ShoppingBag = thick(LBag, 2.2);
export const Megaphone = thick(LMegaphone, 2.2);

const brand = (children: React.ReactNode) => <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>{children}</svg>;
/** Ícone da origem do cliente (Marketing). */
export function SourceIcon({ name }: { name: string }) {
  if (name === 'Instagram') return brand(<><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="#e1306c" strokeWidth="2" /><circle cx="12" cy="12" r="4" fill="none" stroke="#e1306c" strokeWidth="2" /><circle cx="17.2" cy="6.8" r="1.2" fill="#f7a13d" /></>);
  if (name === 'Google') return brand(<><path d="M12 5a7 7 0 0 1 4.9 2l2.2-2.2A10 10 0 0 0 3.1 7.500l2.800 2.200A6.200 6.200 0 0 1 12 5z" fill="#ea4335" /><path d="M5.900 9.700 3.100 7.500a10 10 0 0 0 0 9l2.800-2.200a6 6 0 0 1 0-4.600z" fill="#fbbc05" /><path d="M12 22a10 10 0 0 0 6.7-2.5l-2.8-2.2A6.2 6.2 0 0 1 5.9 14.3l-2.8 2.2A10 10 0 0 0 12 22z" fill="#34a853" /><path d="M22 12H12v4h5.6a5 5 0 0 1-1.7 2.300l2.8 2.200C20.800 18.6 22 15.600 22 12z" fill="#4285f4" /></>);
  if (name === 'Indicação') return <Users size={26} style={{ color: 'var(--gold)' }} />;
  if (name === 'Adesivos') return brand(<path d="M3 3h8l10 10-8 8L3 11zm4.500 3a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z" fill="#45c46a" fillRule="evenodd" />);
  return brand(<g fill="#c9ccd4"><circle cx="5" cy="12" r="2.3" /><circle cx="12" cy="12" r="2.3" /><circle cx="19" cy="12" r="2.3" /></g>);
}
export const Instagram = ({ size = 24, ...p }: P) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r=".8" /></svg>;
