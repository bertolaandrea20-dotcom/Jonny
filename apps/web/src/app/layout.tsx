import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';
import { BottomNav } from '@/components/bottom-nav';

export const metadata: Metadata = {
  title: 'Service to U · Ci pensa U',
  description: 'Pulizie, ripetizioni, pet sitting e babysitter a Milano. Scegli con uno swipe.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>
        <AuthProvider>
          <main className="min-h-screen bg-gray-50/30">
            {children}
          </main>
          <BottomNav />
        </AuthProvider>
      </body>
    </html>
  );
}
