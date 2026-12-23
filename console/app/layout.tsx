import type {Metadata} from 'next';
import {Bricolage_Grotesque, DM_Sans, JetBrains_Mono} from 'next/font/google';
import './globals.css';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PageDrift — Pagination Drift Repair Console',
  description:
    'PageDrift finds pagination bugs (duplicate or skipped rows mid-scroll), fixes them automatically, and proves exact match.',
  openGraph: {
    title: 'PageDrift — Pagination Drift Repair Console',
    description:
      'PageDrift finds pagination bugs (duplicate or skipped rows mid-scroll), fixes them automatically, and proves exact match.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PageDrift — Pagination Drift Repair Console',
    description:
      'PageDrift finds pagination bugs (duplicate or skipped rows mid-scroll), fixes them automatically, and proves exact match.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen overflow-x-hidden antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
