'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { cap, CATEGORIES, when } from '@/lib/zones';

export default function HomePage() {
  const router = useRouter();
  const { user, loading, offline } = useAuth();
  const [next, setNext] = useState<any>(null);
  const [todo, setTodo] = useState<any>(null);
  const pro = user?.role === 'PROFESSIONAL';

  useEffect(() => {
    if (pro) router.replace('/bookings');
    else if (user) {
      api.getClientBookings().then((all) => {
        setTodo(all.find((b) => b.status === 'COMPLETED' && b.payment?.status === 'HELD') ?? null);
        setNext(all.filter((b) => ['PENDING', 'ACCEPTED'].includes(b.status) && new Date(b.scheduledAt) > new Date()).pop() ?? null);
      }).catch(() => {});
    }
  }, [user, pro, router]);

  if (loading || offline || pro) return <Waiting />;

  return (
    <div className="page pt-10">
      {user && <p className="font-semibold text-soft">Ciao {user.firstName}</p>}
      <h1 className="text-[clamp(2.5rem,12vw,3.5rem)] font-extrabold leading-[0.95] tracking-[-0.045em]">Che ti serve oggi?</h1>

      {todo ? (
        <Link href="/bookings" className="block bg-yes text-white rounded-3xl p-5 mt-6">
          <span className="block text-xl font-extrabold">{todo.professional.user.firstName} ha finito il lavoro</span>
          <span className="block mt-1">Controlla e sblocca i soldi</span>
        </Link>
      ) : next && (
        <Link href="/bookings" className="block bg-white rounded-3xl p-5 mt-6">
          <span className="block text-xl font-extrabold">{cap(when(next.scheduledAt))}</span>
          <span className="block text-soft mt-1">{next.service.name} con {next.professional.user.firstName}{next.status === 'PENDING' && ', in attesa di risposta'}</span>
        </Link>
      )}

      <ul className="grid grid-cols-2 gap-3 mt-6">
        {CATEGORIES.map((c, i) => (
          <li key={c.key} className="enter" style={{ animationDelay: `${i * 60}ms` }}>
            <Link href={`/swipe?c=${c.key}`} className="block rounded-3xl overflow-hidden bg-white active:scale-[0.97] transition-transform">
              <img src={c.img} alt="" width={500} height={570} className="w-full aspect-square object-cover" />
              <span className="block px-4 py-3.5 text-lg font-extrabold tracking-tight">{c.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="bg-primary-500 rounded-3xl p-5 mt-3"><strong className="block text-xl font-extrabold tracking-tight">Paghi prima, ma i soldi restano bloccati.</strong><span className="block mt-1">Li sblocchi tu, quando il lavoro è finito.</span></p>

      {!user && <p className="mt-6 text-center">Offri un servizio? <Link href="/register?r=pro" className="link">Iscriviti come professionista</Link></p>}
    </div>
  );
}
