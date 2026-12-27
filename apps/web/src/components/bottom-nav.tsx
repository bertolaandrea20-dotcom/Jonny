'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, Home, MessageCircle, User } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { clsx } from 'clsx';

const links = {
  CLIENT: [
    { href: '/', icon: Home, label: 'Cerca' },
    { href: '/bookings', icon: CalendarDays, label: 'Prenotazioni' },
    { href: '/messages', icon: MessageCircle, label: 'Messaggi' },
    { href: '/profile', icon: User, label: 'Profilo' },
  ],
  PROFESSIONAL: [
    { href: '/bookings', icon: CalendarDays, label: 'Richieste' },
    { href: '/messages', icon: MessageCircle, label: 'Messaggi' },
    { href: '/profile', icon: User, label: 'Profilo' },
  ],
};

const HIDDEN = ['/login', '/register', '/landing', '/privacy', '/messages/chat'];

export function BottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();

  if (HIDDEN.some((p) => pathname.startsWith(p))) return null;

  if (!user) return null;

  const items = links[user.role === 'PROFESSIONAL' ? 'PROFESSIONAL' : 'CLIENT'];

  return (
    <nav className="fixed bottom-4 left-4 right-4 z-50">
      <div className="max-w-lg mx-auto">
        <div className="bg-white/90 backdrop-blur-xl rounded-2xl shadow-lg shadow-gray-900/10 border border-white/50 flex justify-around items-center py-2 px-2">
          {items.map((link) => {
            const isActive = pathname.replace(/(.)\/$/, '$1') === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={clsx(
                  'flex flex-col items-center gap-0.5 px-4 py-2 rounded-xl transition-all duration-200',
                  isActive
                    ? 'text-primary-600 bg-primary-50'
                    : 'text-gray-500 hover:text-gray-700',
                )}
              >
                <link.icon size={22} strokeWidth={isActive ? 2.5 : 1.8} />
                <span className={clsx(
                  'text-[11px]',
                  isActive ? 'font-semibold' : 'font-medium',
                )}>{link.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
