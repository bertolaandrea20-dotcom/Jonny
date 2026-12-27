'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth-context';
import { CATEGORIES, when } from '@/lib/zones';

export default function HomePage() {
  const router = useRouter();
  const { user } = useRequireUser();
  const [next, setNext] = useState<any>(null);
  const pro = user?.role === 'PROFESSIONAL';

  useEffect(() => {
    if (pro) router.replace('/bookings');
    else if (user) {
      api.getClientBookings()
        .then((all) => setNext(all.filter((b) => ['PENDING', 'ACCEPTED'].includes(b.status)).pop() ?? null))
        .catch(() => {});
    }
  }, [user, pro, router]);

  if (!user || pro) return <Waiting />;

  return (
    <div>
      <div className="gradient-hero px-5 pt-14 pb-16 rounded-b-[2.5rem] text-white">
        <div className="max-w-lg mx-auto">
          <p className="font-medium text-white/90">Ciao {user.firstName}</p>
          <h1 className="text-3xl font-extrabold tracking-tight mt-1">Di cosa hai bisogno?</h1>
        </div>
      </div>
      <div className="page-container -mt-9 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {CATEGORIES.map((c) => (
            <Link key={c.key} href={`/swipe?c=${c.key}`} className="card-elevated p-5 active:scale-[0.97] transition-transform">
              <span className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${c.gradient} grid place-items-center text-3xl`}>{c.icon}</span>
              <span className="block font-bold text-lg mt-3 text-gray-900">{c.label}</span>
            </Link>
          ))}
        </div>
        {next && (
          <Link href="/bookings" className="card-elevated p-4 block">
            <p className="text-xs font-bold text-primary-600">Prossimo appuntamento</p>
            <p className="font-bold text-gray-900 mt-1">{next.service.name} con {next.professional.user.firstName}</p>
            <p className="text-sm text-gray-500">{when(next.scheduledAt)}</p>
          </Link>
        )}
        <div className="bg-primary-50 rounded-3xl p-4 flex gap-3">
          <Lock className="text-primary-600 flex-shrink-0" size={22} />
          <p className="text-sm text-gray-700"><strong>Paghi subito, ma i soldi restano bloccati.</strong> Il professionista li riceve solo quando confermi che il lavoro è finito.</p>
        </div>
      </div>
    </div>
  );
}
