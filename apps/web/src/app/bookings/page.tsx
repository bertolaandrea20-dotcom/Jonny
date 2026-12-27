'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, LockOpen, MapPin, MessageCircle, Phone, Star } from 'lucide-react';
import { clsx } from 'clsx';
import { Avatar } from '@/components/avatar';
import { Empty, ErrorBox, Header, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth-context';
import { euro, when } from '@/lib/zones';

const STATUS: Record<string, [string, string]> = {
  PENDING: ['In attesa', 'bg-amber-50 text-amber-800'],
  ACCEPTED: ['Confermata', 'bg-blue-50 text-blue-800'],
  IN_PROGRESS: ['In corso', 'bg-violet-50 text-violet-800'],
  COMPLETED: ['Conclusa', 'bg-emerald-50 text-emerald-800'],
  CANCELLED: ['Annullata', 'bg-gray-100 text-gray-600'],
  DISPUTED: ['Segnalata', 'bg-red-50 text-red-800'],
};

function Money({ b, pro }: { b: any; pro: boolean }) {
  const s = b.payment?.status;
  if (!s) return null;
  const amount = euro(b.payment.amount);
  const text = s === 'HELD' ? (pro ? `${amount} bloccati per te` : `${amount} bloccati`) : s === 'RELEASED' ? (pro ? `${amount} sbloccati per te` : `${amount} al professionista`) : s === 'REFUNDED' ? `${amount} ${pro ? 'restituiti al cliente' : 'restituiti a te'}` : `${amount} in attesa`;
  const Icon = s === 'HELD' ? Lock : LockOpen;
  return <p className={clsx('flex items-center gap-2 text-sm font-bold mt-3', s === 'HELD' ? 'text-primary-600' : s === 'RELEASED' ? 'text-emerald-700' : 'text-gray-500')}><Icon size={17} />{text}</p>;
}

function Review({ id, onDone }: { id: string; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const send = () => api.reviewBooking(id, rating, comment || undefined).then(onDone).catch((e) => setError(e.message));
  return (
    <div className="mt-4 bg-gray-50 rounded-2xl p-4">
      <p className="text-sm font-bold">Com&apos;è andata?</p>
      <div className="flex gap-1 my-2">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setRating(n)} aria-label={`${n} stelle`} className="p-1"><Star size={28} className={n <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-300'} /></button>)}</div>
      {rating > 0 && <><textarea className="input-field text-sm" rows={2} maxLength={500} placeholder="Vuoi aggiungere qualcosa?" value={comment} onChange={(e) => setComment(e.target.value)} /><button onClick={send} className="btn-primary w-full mt-2 !py-3">Invia recensione</button></>}
      <ErrorBox>{error}</ErrorBox>
    </div>
  );
}

function Bookings() {
  const router = useRouter();
  const fresh = useSearchParams().get('nuova');
  const { user } = useRequireUser();
  const pro = user?.role === 'PROFESSIONAL';
  const [list, setList] = useState<any[] | null>(null);
  const [setup, setSetup] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(() => {
    if (!user) return Promise.resolve();
    return (pro ? api.getProfessionalBookings() : api.getClientBookings()).then((x) => { setList(x); setError(''); }).catch((e) => setError(e.message));
  }, [user, pro]);

  useEffect(() => {
    load();
    if (pro) api.getMyProfessionalProfile().then((p) => setSetup([!p.services.length && 'aggiungi un servizio con il prezzo', !p.availability.length && 'scegli i tuoi orari'].filter(Boolean) as string[])).catch(() => {});
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, [load, pro]);

  if (!user || (!list && !error)) return <Waiting />;

  const act = async (id: string, fn: () => Promise<unknown>, ask?: string) => {
    if (ask && !confirm(ask)) return;
    setBusy(id);
    try { await fn(); await load(); } catch (e: any) { setError(e.message); }
    setBusy('');
  };
  const order = ['PENDING', 'ACCEPTED', 'IN_PROGRESS'];
  const rows = [...(list ?? [])].sort((a, b) => Number(order.includes(b.status)) - Number(order.includes(a.status)) || (order.includes(a.status) ? +new Date(a.scheduledAt) - +new Date(b.scheduledAt) : +new Date(b.scheduledAt) - +new Date(a.scheduledAt)));

  return (
    <>
      <Header title={pro ? 'Richieste' : 'Prenotazioni'} sub={pro ? 'Accetti tu, quando vuoi tu.' : 'Tutto quello che hai prenotato.'} />
      <div className="page-container -mt-3 space-y-3">
        {fresh && <p className="bg-emerald-50 text-emerald-800 font-semibold text-sm rounded-2xl px-4 py-3">Richiesta inviata. I soldi sono bloccati al sicuro, ora aspettiamo la conferma.</p>}
        {pro && setup.length > 0 && <Link href="/profile" className="block bg-primary-500 text-white rounded-3xl p-5"><b className="text-lg">I clienti non ti vedono ancora</b><span className="block text-sm mt-1">Per comparire nelle ricerche: {setup.join(' e ')}.</span></Link>}
        <ErrorBox>{error}</ErrorBox>
        {list?.length === 0 && <Empty icon={pro ? '📬' : '📅'} title={pro ? 'Nessuna richiesta, per ora' : 'Ancora nessuna prenotazione'} text={pro ? 'Quando un cliente ti sceglie la trovi qui.' : 'Trova chi ti serve in pochi secondi.'} action={pro ? undefined : <button className="btn-primary" onClick={() => router.push('/')}>Cerca un servizio</button>} />}
        {rows.map((b) => {
          const o = pro ? b.client : b.professional.user;
          const off = busy === b.id;
          const past = new Date(b.scheduledAt) <= new Date();
          const btn = 'flex-1 rounded-2xl py-3 text-sm font-bold disabled:opacity-50';
          return (
            <article key={b.id} className="card-elevated p-4">
              <div className="flex gap-3">
                <Avatar src={o.avatarUrl} name={`${o.firstName} ${o.lastName}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2"><h2 className="font-bold">{b.service.name}</h2><span className={clsx('text-xs font-bold rounded-full px-2.5 py-1 h-fit whitespace-nowrap', STATUS[b.status][1])}>{STATUS[b.status][0]}</span></div>
                  <p className="text-sm text-gray-600">{o.firstName} {o.lastName}</p>
                  <p className="text-sm font-semibold mt-1">{when(b.scheduledAt)} · {b.duration / 60} {b.duration === 60 ? 'ora' : 'ore'}</p>
                </div>
              </div>
              <Money b={b} pro={pro} />
              {b.address && <p className="flex gap-2 text-sm text-gray-600 mt-2"><MapPin size={16} className="flex-shrink-0" />{b.address}</p>}
              {pro && b.status === 'PENDING' && <p className="text-xs text-gray-500 mt-2">L&apos;indirizzo compare quando accetti.</p>}
              {pro && b.client.phone && <p className="flex gap-2 text-sm text-gray-600 mt-2"><Phone size={16} />{b.client.phone}</p>}
              {b.notes && <p className="text-sm text-gray-600 mt-2 bg-gray-50 rounded-xl px-3 py-2">{b.notes}</p>}

              <div className="flex gap-2 mt-4 empty:hidden">
                {pro && b.status === 'PENDING' && <><button disabled={off} onClick={() => act(b.id, () => api.updateBookingStatus(b.id, 'ACCEPTED'))} className={clsx(btn, 'bg-gray-900 text-white')}>Accetta</button><button disabled={off} onClick={() => act(b.id, () => api.updateBookingStatus(b.id, 'CANCELLED'), 'Rifiuti la richiesta? I soldi tornano al cliente.')} className={clsx(btn, 'bg-gray-100 text-gray-700')}>Rifiuta</button></>}
                {pro && b.status === 'ACCEPTED' && past && <button disabled={off} onClick={() => act(b.id, () => api.updateBookingStatus(b.id, 'COMPLETED'))} className={clsx(btn, 'bg-gray-900 text-white')}>Lavoro concluso</button>}
                {!pro && b.status === 'COMPLETED' && b.payment?.status === 'HELD' && <button disabled={off} onClick={() => act(b.id, () => api.releasePayment(b.id))} className={clsx(btn, 'bg-emerald-600 text-white')}>Tutto a posto, sblocca {euro(b.payment.amount)}</button>}
              </div>
              <div className="flex justify-between items-center mt-3">
                {b.status !== 'CANCELLED' ? <button onClick={() => router.push(`/messages/chat?u=${o.id}&n=${encodeURIComponent(o.firstName)}`)} className="flex items-center gap-1.5 text-sm font-semibold text-primary-600 py-1"><MessageCircle size={17} />Scrivi</button> : <span />}
                {['PENDING', 'ACCEPTED'].includes(b.status) && !(pro && b.status === 'PENDING') && <button disabled={off} onClick={() => act(b.id, () => api.updateBookingStatus(b.id, 'CANCELLED'), pro ? 'Annulli il lavoro? I soldi tornano al cliente.' : 'Annulli la prenotazione? I soldi tornano a te.')} className="text-sm text-gray-500 underline py-1">Annulla</button>}
                {!pro && b.status === 'COMPLETED' && b.payment?.status === 'HELD' && <button disabled={off} onClick={() => act(b.id, () => api.updateBookingStatus(b.id, 'DISPUTED'), 'Segnali un problema? I soldi restano bloccati finché non lo risolviamo.')} className="text-sm text-gray-500 underline py-1">C&apos;è un problema</button>}
              </div>
              {b.review && <p className="text-sm text-gray-600 mt-2">{'★'.repeat(b.review.rating)} {b.review.comment}</p>}
              {!pro && b.status === 'COMPLETED' && b.payment?.status === 'RELEASED' && !b.review && <Review id={b.id} onDone={load} />}
            </article>
          );
        })}
      </div>
    </>
  );
}

export default function BookingsPage() {
  return <Suspense fallback={<Waiting />}><Bookings /></Suspense>;
}
