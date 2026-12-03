// Ícones desenhados para as telas de celular, no formato dos que aparecem nas artes.
import type { SVGProps } from 'react';

const Base = ({ children, ...p }: SVGProps<SVGSVGElement>) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}>{children}</svg>
);

export const BarberScissors = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}><circle cx="5.8" cy="18.4" r="3.1" /><circle cx="18.2" cy="18.4" r="3.1" /><path d="M7.9 16.1 19.4 3.4M16.1 16.1 4.6 3.4M3.8 4.9 6 2.9M20.2 4.9 18 2.9" /></Base>
);
export const Bag = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}><path d="M5.6 8.2h12.8l1.1 12.3a.9.9 0 0 1-.9 1H5.4a.9.9 0 0 1-.9-1z" /><path d="M8.6 10.8V6.2a3.4 3.4 0 0 1 6.8 0v4.6" /></Base>
);
export const Storefront = (p: SVGProps<SVGSVGElement>) => (
  <Base {...p}><path d="M4.2 3.5h15.6l1.7 5.3h-19zM2.5 8.8c0 2.9 4.75 2.9 4.75 0 0 2.9 4.75 2.9 4.75 0 0 2.9 4.75 2.9 4.75 0 0 2.9 4.75 2.9 4.75 0M4.4 11.6v9.4h15.2v-9.4M9 21v-5.4h6V21" /></Base>
);
export const Beard = (p: SVGProps<SVGSVGElement>) => (
  <Base fill="currentColor" stroke="none" {...p}><path fillRule="evenodd" d="M5.9 8.4C5.5 3.800 8.500 1.500 12 1.500s6.500 2.300 6.100 6.900c-1-2.300-2.700-3.100-6.100-3.100S6.900 6.100 5.9 8.4zM5.2 9.800c.8 0 1.600.8 1.700 2.400 1.100.1 2.100 1.300 5.100 1.300s4-1.200 5.100-1.300c.1-1.600.9-2.400 1.7-2.4.4 4.1.1 7.1-1.7 9.300-1.500 1.9-3 3.600-5.100 3.600s-3.600-1.700-5.100-3.600C5.100 16.900 4.8 13.900 5.2 9.800zM9.300 16.300c.9 1.900 4.500 1.9 5.4 0-1.2-.9-4.2-.9-5.4 0z" /></Base>
);
