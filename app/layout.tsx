import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  display: 'swap',
  variable: '--font-jakarta',
});

export const metadata: Metadata = {
  title: 'KAIROS GT — Atelier Configurator',
  description:
    'Four-step grand tourer configurator for the KAIROS GT dual-motor electric coupe.',
  openGraph: {
    title: 'KAIROS GT — Atelier Configurator',
    description:
      'Four-step grand tourer configurator for the KAIROS GT dual-motor electric coupe.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KAIROS GT — Atelier Configurator',
    description:
      'Four-step grand tourer configurator for the KAIROS GT dual-motor electric coupe.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
