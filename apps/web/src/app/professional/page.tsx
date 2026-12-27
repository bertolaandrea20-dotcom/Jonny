'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Check, Lock, MessageCircle, Star } from 'lucide-react';
import { clsx } from 'clsx';
import { ErrorBox, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { cap, categoryOf, dayName, euro, hours, romeToIso, store } from '@/lib/zones';

const DURATIONS = [60, 90, 120, 180, 240];
const PARTS: [string, string, string][] = [['Mattina', '00:00', '13:00'], ['Pomeriggio', '13:00', '18:00'], ['Sera', '18:00', '24:00']];

function Professional() {
  const router = useRouter();
  const q = useSearchParams();
  const id = q.get('id') ?? '';
  const { user, loading } = useAuth();
  const [p, setP] = useState<any>(null);
  const [step, setStep] = useState<'quando' | 'conferma' | 'fatto'>('quando');
  const [service, setService] = useState('');
  const [duration, setDuration] = useState(120);
  const [cal, setCal] = useState<{ date: string; slots: string[] }[] | null>(null);
  const [day, setDay] = useState('');
  const [time, setTime] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const draftKey = `bozza-${id}`;

  useEffect(() => {
    if (!id) { setError('Questa pagina non esiste più.'); return; }
    api.getPublicProfile(id).then((x) => {
      // Chi torna dalla registrazione ritrova quello che aveva scelto
      const d = JSON.parse(store.get(`bozza-${id}`) ?? 'null');
      const mine = x.services.filter((s: any) => s.service.category === q.get('c'));
      setService(d?.service ?? q.get('s') ?? (mine[0] ?? x.services[0])?.serviceId ?? '');
      if (d) { setDuration(d.duration); setDay(d.day); setTime(d.time); setAddress(d.address); setNotes(d.notes); setStep('conferma'); }
      setP(x);
    }).catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!p) return;
    let live = true;
    api.getCalendar(id, duration).then((c) => {
      if (!live) return;
      setCal(c);
      const free = (d: string) => c.find((x) => x.date === d)?.slots ?? [];
      const next = free(day).length ? day : c.find((x) => x.slots.length)?.date ?? '';
      setDay(next);
      if (!free(next).includes(time)) { setTime(''); setStep((s) => (s === 'conferma' ? 'quando' : s)); }
    }).catch((e) => live && setError(e.message));
    return () => { live = false; };
    // Il giorno e l'ora scelti si ricontrollano solo quando arrivano orari nuovi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, id, duration, reload]);

  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  if (loading || (!p && !error)) return <Waiting />;
  if (!p) return <div className="page pt-16 space-y-4"><ErrorBox>{error}</ErrorBox><Link href="/" className="btn-primary w-full">Cerca un servizio</Link></div>;

  const name = p.user.firstName;
  const chosen = p.services.find((s: any) => s.serviceId === service);
  const rate = chosen?.customRate ?? p.hourlyRate ?? 0;
  const total = Math.round((rate * duration) / 60 * 100) / 100;
  const slots = cal?.find((c) => c.date === day)?.slots ?? [];
  const img = categoryOf(chosen?.service.category ?? '').img;
  const saveDraft = () => store.set(draftKey, JSON.stringify({ service, duration, day, time, address, notes }));
  const here = `/professional?id=${id}`;

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { saveDraft(); router.push(`/register?next=${encodeURIComponent(here)}`); return; }
    setBusy(true);
    setError('');
    try {
      await api.createBooking({ professionalId: id, serviceId: service, scheduledAt: romeToIso(day, time), duration, address, notes: notes || undefined });
      store.remove(draftKey);
      setStep('fatto');
    } catch (err: any) {
      setError(err.message);
      setReload((n) => n + 1);
    }
    setBusy(false);
  };

  if (step === 'fatto') return (
    <div className="min-h-[100dvh] bg-primary-500 flex flex-col">
      <div className="page !pb-8 pt-16 w-full flex-1 flex flex-col">
        <Lock size={88} strokeWidth={2.4} className="enter" aria-hidden />
        <h1 className="enter text-[clamp(3rem,15vw,4.5rem)] font-extrabold leading-[0.9] tracking-[-0.05em] mt-6" style={{ animationDelay: '80ms' }}>{euro(total)} bloccati</h1>
        <p className="enter text-xl font-semibold mt-4" style={{ animationDelay: '160ms' }}>{name} riceve ora la tua richiesta per {dayName(day)} alle {time}.</p>
        <p className="enter text-lg mt-3" style={{ animationDelay: '220ms' }}>Se accetta, la trovi confermata tra le prenotazioni. Se non può, i soldi tornano a te.</p>
        <div className="grid gap-2 mt-auto pt-10"><Link href="/bookings" className="btn-primary">Vedi la prenotazione</Link></div>
      </div>
    </div>
  );

  const bar = (button: React.ReactNode) => (
    <div className="fixed bottom-0 inset-x-0 z-30 bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-lg mx-auto px-5 py-3 flex items-center gap-4">{button}</div>
    </div>
  );

  if (step === 'conferma') return (
    <form onSubmit={book} className="page pt-4 !pb-36">
      <button type="button" onClick={() => setStep('quando')} aria-label="Torna agli orari" className="w-11 h-11 -ml-2 grid place-items-center"><ArrowLeft /></button>
      <h1 className="text-4xl font-extrabold leading-none mt-2">Dove deve venire?</h1>
      <div className="panel mt-6 space-y-5">
        <label className="block font-bold">Indirizzo
          <input className="input-field mt-2 font-normal" required minLength={5} maxLength={300} autoComplete="street-address" placeholder="Via, numero e citofono" value={address} onChange={(e) => setAddress(e.target.value)} />
          <span className="block font-normal text-soft mt-2">{name} lo vede solo dopo aver accettato.</span>
        </label>
        <label className="block font-bold">Qualcosa da sapere? <span className="font-normal text-soft">Facoltativo</span>
          <textarea className="input-field mt-2 font-normal" rows={2} maxLength={500} placeholder="Per esempio: c’è un gatto, terzo piano senza ascensore" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
      </div>
      <dl className="panel mt-3 space-y-2 text-lg">
        {[[chosen?.service.name, `con ${name}`], [cap(dayName(day)), `${time}, ${hours(duration)}`]].map(([a, b]) => <div key={a} className="flex justify-between gap-4"><dt className="font-bold">{a}</dt><dd className="text-right">{b}</dd></div>)}
        <div className="flex justify-between items-baseline pt-3"><dt className="font-bold">Totale</dt><dd className="text-3xl font-extrabold tracking-tight">{euro(total)}</dd></div>
      </dl>
      <div className="bg-primary-500 rounded-3xl p-5 mt-3">
        <h2 className="text-xl font-extrabold flex gap-2 items-center"><Lock size={22} strokeWidth={2.6} aria-hidden />Cosa succede ai soldi</h2>
        <ul className="mt-3 space-y-2">
          {['Paghi ora e restano bloccati.', `${name} li riceve solo quando confermi che il lavoro è finito.`, `Se ${name} rifiuta, tornano a te.`].map((t) => <li key={t} className="flex gap-2"><Check size={20} strokeWidth={3} className="flex-shrink-0 mt-0.5" aria-hidden />{t}</li>)}
        </ul>
      </div>
      <p className="mt-3 font-semibold px-1">Versione di prova: il pagamento è simulato, non spendi nulla.</p>
      <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>
      {bar(<button className="btn-primary w-full" disabled={busy}>{busy ? 'Un attimo…' : user ? `Paga e blocca ${euro(total)}` : 'Continua con il tuo account'}</button>)}
    </form>
  );

  return (
    <div className="!pb-36 max-w-lg mx-auto">
      <div className="relative">
        <img src={p.user.avatarUrl ?? img} alt="" className="w-full h-60 object-cover sm:rounded-b-3xl" />
        <button type="button" onClick={() => router.back()} aria-label="Indietro" className="absolute top-4 left-4 w-12 h-12 rounded-full bg-white grid place-items-center"><ArrowLeft /></button>
        {user && user.role === 'CLIENT' && <Link href={`/messages/chat?u=${p.userId}&n=${encodeURIComponent(name)}`} className="absolute top-4 right-4 h-12 px-5 rounded-full bg-white font-bold flex items-center gap-2"><MessageCircle size={20} aria-hidden />Scrivi</Link>}
      </div>
      <div className="px-5 pt-5 space-y-7">
        <header>
          <h1 className="text-4xl font-extrabold leading-none">{p.user.firstName} {p.user.lastName}</h1>
          <p className="mt-2 flex items-center gap-1.5 font-semibold">{p.averageRating ? <><Star size={17} className="fill-ink" aria-hidden />{p.averageRating.toLocaleString('it-IT', { maximumFractionDigits: 1 })}, {p.reviewCount} {p.reviewCount === 1 ? 'recensione' : 'recensioni'}</> : 'Nuovo su Service to U'}</p>
          {p.bio && <p className="mt-3 text-lg">{p.bio}</p>}
        </header>
        <section>
          <h2 className="text-xl font-extrabold mb-3">Che cosa</h2>
          <div className="grid gap-2">{p.services.map((s: any) => <button key={s.serviceId} aria-pressed={s.serviceId === service} onClick={() => setService(s.serviceId)} className="chip !bg-white aria-pressed:!bg-ink flex justify-between items-center py-3.5 text-left"><span>{s.service.name}</span><span className="font-extrabold">{euro(s.customRate ?? p.hourlyRate ?? 0)} l’ora</span></button>)}</div>
        </section>
        <section>
          <h2 className="text-xl font-extrabold mb-3">Per quanto</h2>
          <div className="flex flex-wrap gap-2">{DURATIONS.map((d) => <button key={d} aria-pressed={d === duration} onClick={() => setDuration(d)} className="chip !bg-white aria-pressed:!bg-ink">{hours(d)}</button>)}</div>
        </section>
        <section>
          <h2 className="text-xl font-extrabold mb-3">Quando</h2>
          <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-5 px-5">
            {cal?.map((c) => {
              const d = new Date(`${c.date}T12:00:00Z`);
              return (
                <button key={c.date} disabled={!c.slots.length} aria-pressed={c.date === day} aria-label={`${dayName(c.date)}${c.slots.length ? '' : ', nessun orario libero'}`} onClick={() => { setDay(c.date); setTime(''); }}
                  className="flex-shrink-0 w-[62px] h-[76px] rounded-2xl bg-white aria-pressed:bg-ink aria-pressed:text-white disabled:bg-transparent disabled:text-soft/60 disabled:line-through">
                  <span className="block text-sm font-semibold">{d.toLocaleDateString('it-IT', { weekday: 'short' })}</span><span className="block text-2xl font-extrabold">{d.getUTCDate()}</span>
                </button>
              );
            }) ?? <div className="h-[76px] w-full rounded-2xl bg-tone animate-pulse" />}
          </div>
          {cal && !day && <p className="mt-4 font-semibold">Nessun orario libero nei prossimi 14 giorni. Prova una durata più breve.</p>}
          {PARTS.map(([part, from, to]) => {
            const s = slots.filter((t) => t >= from && t < to);
            return s.length ? <div key={part} className="mt-4"><h3 className="font-semibold text-soft mb-2 !tracking-normal">{part}</h3><div className="grid grid-cols-4 gap-2">{s.map((t) => <button key={t} aria-pressed={t === time} onClick={() => setTime(t)} className="chip !bg-white aria-pressed:!bg-ink !px-0 tabular-nums">{t}</button>)}</div></div> : null;
          })}
        </section>
        <ErrorBox>{error}</ErrorBox>
        {p.reviewsReceived.length > 0 && (
          <section><h2 className="text-xl font-extrabold mb-3">Cosa dicono i clienti</h2>
            <ul className="space-y-2">{p.reviewsReceived.map((r: any) => <li key={r.id} className="panel"><p className="font-bold">{r.reviewer.firstName} {r.reviewer.lastName} <span aria-label={`${r.rating} stelle su 5`}>{'★'.repeat(r.rating)}</span></p>{r.comment && <p className="mt-1">{r.comment}</p>}</li>)}</ul></section>
        )}
      </div>
      {bar(<><p className="flex-1 leading-tight"><b className="block text-2xl font-extrabold tracking-tight">{euro(total)}</b><span className={clsx('text-soft')}>{time ? `${cap(dayName(day))}, ${time}` : hours(duration)}</span></p><button className="btn-primary" disabled={!time || !service || !total} onClick={() => { setError(''); setStep('conferma'); }}>{time ? 'Continua' : 'Scegli un orario'}</button></>)}
    </div>
  );
}

export default function ProfessionalPage() {
  return <Suspense fallback={<Waiting />}><Professional /></Suspense>;
}
