'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, LogIn, MessageCircle, Search, User } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { clsx } from 'clsx';

const ME = [
  { href: '/messages', icon: MessageCircle, label: 'Messaggi' },
  { href: '/profile', icon: User, label: 'Profilo' },
];
const LINKS = {
  GUEST: [{ href: '/', icon: Search, label: 'Cerca' }, { href: '/login', icon: LogIn, label: 'Entra' }],
  CLIENT: [{ href: '/', icon: Search, label: 'Cerca' }, { href: '/bookings', icon: CalendarDays, label: 'Prenotazioni' }, ...ME],
  PROFESSIONAL: [{ href: '/bookings', icon: CalendarDays, label: 'Lavori' }, ...ME],
};
// Dove c'è un compito da finire la barra sparisce: resta una sola azione in basso
const HIDDEN = ['/login', '/register', '/landing', '/privacy', '/messages/chat', '/professional'];

export function BottomNav() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  if (loading || HIDDEN.some((p) => pathname.startsWith(p))) return null;
  const items = LINKS[!user ? 'GUEST' : user.role === 'PROFESSIONAL' ? 'PROFESSIONAL' : 'CLIENT'];
  return (
    <nav aria-label="Principale" className="fixed bottom-0 inset-x-0 z-40 bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-lg mx-auto flex">
        {items.map(({ href, icon: Icon, label }) => {
          const on = pathname.replace(/(.)\/$/, '$1') === href;
          return (
            <Link key={href} href={href} aria-current={on ? 'page' : undefined} className={clsx('flex-1 flex flex-col items-center justify-center gap-1 h-[68px] text-[13px]', on ? 'font-bold text-ink' : 'font-medium text-soft')}>
              <span className={clsx('grid place-items-center w-14 h-8 rounded-full transition-colors', on && 'bg-primary-500')}><Icon size={22} strokeWidth={on ? 2.5 : 2} aria-hidden /></span>
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
