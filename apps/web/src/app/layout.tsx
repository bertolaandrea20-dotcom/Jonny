import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';
import { BottomNav } from '@/components/bottom-nav';

// Il carattere è servito dal sito: nessuna richiesta a Google
const inter = localFont({ src: '../fonts/inter.woff2', weight: '100 900', variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: 'Service to U · Consideralo fatto',
  description: 'Pulizie, ripetizioni, pet sitting e babysitter a Milano. Scegli con uno swipe.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className={inter.variable}>
      <body>
        <AuthProvider>
          <main className="min-h-[100dvh]">{children}</main>
          <BottomNav />
        </AuthProvider>
      </body>
    </html>
  );
}
