'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, MapPin, MessageCircle, Phone, Star, StickyNote } from 'lucide-react';
import { clsx } from 'clsx';
import { Avatar } from '@/components/avatar';
import { Empty, ErrorBox, Header, MoneyTrack, Sheet, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth-context';
import { cap, CATEGORIES, euro, hours, when } from '@/lib/zones';

/** Una frase per ogni momento: cosa succede adesso e a chi tocca. */
function now(b: any, pro: boolean, name: string): string {
  const past = new Date(b.scheduledAt) <= new Date();
  switch (b.status) {
    case 'PENDING': return pro ? `${name} aspetta la tua risposta.` : `Aspettiamo la risposta di ${name}.`;
    case 'ACCEPTED': return pro ? (past ? 'Hai finito? Segna il lavoro come concluso.' : `Confermato. Quando hai finito, torna qui.`) : `Confermato. ${name} viene da te.`;
    case 'IN_PROGRESS': return 'Lavoro in corso.';
    case 'COMPLETED': return b.payment?.status === 'HELD' ? (pro ? `Aspettiamo che ${name} confermi e sblocchi i soldi.` : `${name} ha finito. Se è tutto a posto, sblocca i soldi.`) : 'Lavoro concluso.';
    case 'DISPUTED': return pro ? `${name} ha segnalato un problema. I soldi restano fermi finché non lo risolviamo.` : 'Hai segnalato un problema. I soldi restano fermi finché non lo risolviamo.';
    default: return 'Annullata.';
  }
}

type Ask = { title: string; text: string; yes: string; no: string; run: () => Promise<unknown>; id: string };

function Review({ id, onDone }: { id: string; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const send = () => api.reviewBooking(id, rating, comment || undefined).then(onDone).catch((e) => setError(e.message));
  return (
    <div className="mt-4 bg-ground rounded-2xl p-4">
      <p className="text-lg font-extrabold">Com’è andata?</p>
      <div className="flex gap-1 my-2">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setRating(n)} aria-label={`${n} ${n === 1 ? 'stella' : 'stelle'}`} aria-pressed={n === rating} className="p-1.5"><Star size={32} className={n <= rating ? 'fill-ink' : 'text-soft'} /></button>)}</div>
      {rating > 0 && <><textarea className="input-field !bg-white" rows={2} maxLength={500} aria-label="Commento" placeholder="Racconta com’è andata, se ti va" value={comment} onChange={(e) => setComment(e.target.value)} /><button onClick={send} className="btn-primary w-full mt-2">Invia recensione</button></>}
      <ErrorBox>{error}</ErrorBox>
    </div>
  );
}

function Bookings() {
  const router = useRouter();
  const { user } = useRequireUser();
  const pro = user?.role === 'PROFESSIONAL';
  const [list, setList] = useState<any[] | null>(null);
  const [setup, setSetup] = useState<{ services: boolean; hours: boolean; bio: boolean } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [ask, setAsk] = useState<Ask | null>(null);

  const load = useCallback(() => {
    if (!user) return Promise.resolve();
    return (pro ? api.getProfessionalBookings() : api.getClientBookings()).then((x) => { setList(x); setError(''); }).catch((e) => setError(e.message));
  }, [user, pro]);

  useEffect(() => {
    load();
    if (pro) api.getMyProfessionalProfile().then((p) => setSetup({ services: !!p.services.length, hours: !!p.availability.length, bio: !!p.bio })).catch(() => {});
    const t = setInterval(load, 20_000);
    return () => clearInterval(t);
  }, [load, pro]);

  if (!user || (!list && !error)) return <Waiting />;

  const act = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    try { await fn(); await load(); } catch (e: any) { setError(e.message); window.scrollTo(0, 0); }
    setBusy('');
    setAsk(null);
  };
  const open = ['PENDING', 'ACCEPTED', 'IN_PROGRESS'];
  const active = (b: any) => open.includes(b.status) || (b.status === 'COMPLETED' && b.payment?.status === 'HELD') || b.status === 'DISPUTED';
  // Prima quello che aspetta me, poi in ordine di data
  const mine = (b: any) => (pro ? b.status === 'PENDING' || (b.status === 'ACCEPTED' && new Date(b.scheduledAt) <= new Date()) : b.status === 'COMPLETED' && b.payment?.status === 'HELD');
  const todo = (list ?? []).filter(active).sort((a, b) => Number(mine(b)) - Number(mine(a)) || +new Date(a.scheduledAt) - +new Date(b.scheduledAt));
  const done = (list ?? []).filter((b) => !active(b)).sort((a, b) => +new Date(b.scheduledAt) - +new Date(a.scheduledAt));
  const steps: [string, boolean][] = setup ? [['Scegli un servizio e il prezzo', setup.services], ['Indica quando lavori', setup.hours], ['Presentati in due righe', setup.bio]] : [];
  const visible = setup?.services && setup.hours;

  const card = (b: any) => {
    const o = pro ? b.client : b.professional.user;
    const off = busy === b.id;
    const past = new Date(b.scheduledAt) <= new Date();
    const refund = b.payment ? euro(b.payment.amount) : 'I soldi';
    const cancel = () => setAsk(pro
      ? { id: b.id, title: b.status === 'PENDING' ? 'Rifiuti questa richiesta?' : 'Annulli questo lavoro?', text: `${refund} tornano a ${o.firstName} e la richiesta si chiude.`, yes: b.status === 'PENDING' ? 'Rifiuta la richiesta' : 'Annulla il lavoro', no: 'Torna indietro', run: () => api.updateBookingStatus(b.id, 'CANCELLED') }
      : { id: b.id, title: 'Annulli la prenotazione?', text: `${refund} tornano a te e ${o.firstName} libera l’orario.`, yes: 'Annulla la prenotazione', no: 'Tieni la prenotazione', run: () => api.updateBookingStatus(b.id, 'CANCELLED') });
    return (
      <article key={b.id} className="panel">
        <h2 className="text-2xl font-extrabold leading-tight">{cap(when(b.scheduledAt))}</h2>
        <div className="flex items-center gap-3 mt-3">
          <Avatar src={o.avatarUrl} name={o.firstName} />
          <p className="flex-1 min-w-0 leading-snug"><b>{b.service.name}</b>, {hours(b.duration)}<span className="block text-soft">{pro ? 'per' : 'con'} {o.firstName} {o.lastName}</span></p>
          {active(b) && <button onClick={() => router.push(`/messages/chat?u=${o.id}&n=${encodeURIComponent(o.firstName)}`)} aria-label={`Scrivi a ${o.firstName}`} className="w-12 h-12 rounded-full bg-ground grid place-items-center"><MessageCircle size={22} /></button>}
        </div>
        <p className="font-semibold my-4">{now(b, pro, o.firstName)}</p>
        <MoneyTrack status={b.status} payment={b.payment} pro={pro} />
        {active(b) && (b.address || b.notes || (pro && (b.client.phone || b.status === 'PENDING'))) && (
          <div className="mt-4 space-y-2">
            {b.address ? <p className="flex gap-2"><MapPin size={20} className="flex-shrink-0 mt-0.5" aria-hidden />{b.address}</p> : pro && <p className="flex gap-2 text-soft"><MapPin size={20} className="flex-shrink-0 mt-0.5" aria-hidden />L’indirizzo compare quando accetti</p>}
            {pro && b.client.phone && <p className="flex gap-2"><Phone size={20} className="flex-shrink-0 mt-0.5" aria-hidden /><a className="link" href={`tel:${b.client.phone}`}>{b.client.phone}</a></p>}
            {b.notes && <p className="flex gap-2"><StickyNote size={20} className="flex-shrink-0 mt-0.5" aria-hidden />{b.notes}</p>}
          </div>
        )}
        <div className="grid gap-2 mt-4 empty:hidden">
          {pro && b.status === 'PENDING' && <><button disabled={off} onClick={() => act(b.id, () => api.updateBookingStatus(b.id, 'ACCEPTED'))} className="btn-yes">Accetta</button><button disabled={off} onClick={cancel} className="btn-secondary">Rifiuta</button></>}
          {pro && b.status === 'ACCEPTED' && past && <button disabled={off} onClick={() => act(b.id, () => api.updateBookingStatus(b.id, 'COMPLETED'))} className="btn-yes">Lavoro concluso</button>}
          {!pro && b.status === 'COMPLETED' && b.payment?.status === 'HELD' && <>
            <button disabled={off} onClick={() => act(b.id, () => api.releasePayment(b.id))} className="btn-yes">Tutto a posto, sblocca {euro(b.payment.amount)}</button>
            <button disabled={off} onClick={() => setAsk({ id: b.id, title: 'Qualcosa non va?', text: `${euro(b.payment.amount)} restano bloccati e il lavoro viene segnalato. Intanto puoi scrivere a ${o.firstName}.`, yes: 'Segnala un problema', no: 'Torna indietro', run: () => api.updateBookingStatus(b.id, 'DISPUTED') })} className="btn-secondary">C’è un problema</button>
          </>}
        </div>
        {(b.status === 'ACCEPTED' || (!pro && b.status === 'PENDING')) && <button disabled={off} onClick={cancel} className="link mt-4 min-h-[44px]">Annulla {pro ? 'il lavoro' : 'la prenotazione'}</button>}
        {b.review && <p className="mt-4"><span aria-label={`${b.review.rating} stelle su 5`}>{'★'.repeat(b.review.rating)}</span> {b.review.comment}</p>}
        {!pro && b.status === 'COMPLETED' && b.payment?.status === 'RELEASED' && !b.review && <Review id={b.id} onDone={load} />}
      </article>
    );
  };

  return (
    <>
      <Header title={pro ? 'I tuoi lavori' : 'Prenotazioni'} />
      <div className="page space-y-3">
        <ErrorBox>{error}</ErrorBox>
        {pro && setup && !visible && (
          <section className="bg-primary-500 rounded-3xl p-5">
            <h2 className="text-2xl font-extrabold">I clienti non ti vedono ancora</h2>
            <ol className="mt-4 space-y-2.5">{steps.map(([t, ok]) => <li key={t} className="flex items-center gap-3 font-semibold"><span className={clsx('w-7 h-7 rounded-full grid place-items-center', ok ? 'bg-ink text-white' : 'bg-white')}>{ok && <Check size={18} strokeWidth={3} aria-label="fatto" />}</span>{t}</li>)}</ol>
            <Link href="/profile" className="btn-primary w-full mt-5">Completa il profilo</Link>
          </section>
        )}
        {list?.length === 0 && (pro ? (visible && <Empty title="Sei visibile" text="Quando un cliente ti sceglie, la richiesta compare qui. Accetti solo se vuoi." />)
          : <Empty img={CATEGORIES[0].img} title="Niente in programma" text="Scegli un servizio e prenota: qui segui il lavoro e i tuoi soldi." action={<button className="btn-primary w-full" onClick={() => router.push('/')}>Cerca un servizio</button>} />)}
        {todo.map(card)}
        {done.length > 0 && <h2 className="text-2xl font-extrabold pt-6 pb-1">Finiti</h2>}
        {done.map(card)}
      </div>
      {ask && <Sheet {...ask} busy={!!busy} onYes={() => act(ask.id, ask.run)} onClose={() => setAsk(null)} />}
    </>
  );
}

export default function BookingsPage() {
  return <Bookings />;
}
