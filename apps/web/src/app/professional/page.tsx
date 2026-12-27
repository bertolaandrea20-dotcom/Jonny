'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Lock, MessageCircle, Star } from 'lucide-react';
import { clsx } from 'clsx';
import { Avatar } from '@/components/avatar';
import { ErrorBox, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth-context';
import { euro, romeToIso } from '@/lib/zones';

const chip = (on: boolean) => clsx('rounded-2xl border-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap', on ? 'border-primary-500 bg-primary-500 text-white' : 'border-gray-100 bg-white text-gray-700');

function nextDays(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.now() + i * 86_400_000);
    return { iso: d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }), label: d.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', weekday: 'short', day: 'numeric' }) };
  });
}

function Professional() {
  const router = useRouter();
  const q = useSearchParams();
  const id = q.get('id') ?? '';
  const { user } = useRequireUser();
  const [p, setP] = useState<any>(null);
  const [service, setService] = useState(q.get('s') ?? '');
  const [duration, setDuration] = useState(120);
  const [days] = useState(() => nextDays(14));
  const [day, setDay] = useState('');
  const [slots, setSlots] = useState<string[] | null>(null);
  const [time, setTime] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (user && id) api.getPublicProfile(id).then((x) => { setP(x); setService((s) => s || x.services[0]?.serviceId || ''); }).catch((e) => setError(e.message));
  }, [user, id]);

  useEffect(() => {
    if (!day) return;
    let live = true;
    setTime('');
    setSlots(null);
    api.getSlots(id, day, duration).then((s) => live && setSlots(s)).catch((e) => { if (live) { setSlots([]); setError(e.message); } });
    return () => { live = false; };
  }, [id, day, duration, reload]);

  if (!user || (!p && !error)) return <Waiting />;
  if (!p) return <div className="page-container pt-16"><ErrorBox>{error}</ErrorBox></div>;

  const chosen = p.services.find((s: any) => s.serviceId === service);
  const rate = chosen?.customRate ?? p.hourlyRate ?? 0;
  const total = Math.round((rate * duration) / 60 * 100) / 100;

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.createBooking({ professionalId: id, serviceId: service, scheduledAt: romeToIso(day, time), duration, address, notes: notes || undefined });
      router.push('/bookings?nuova=1');
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
      setReload((n) => n + 1);
    }
  };

  return (
    <form onSubmit={book}>
      <div className="gradient-hero px-5 pt-6 pb-16 rounded-b-[2.5rem]">
        <button type="button" onClick={() => router.back()} aria-label="Indietro" className="text-white p-2 -ml-2"><ArrowLeft /></button>
      </div>
      <div className="page-container -mt-12 space-y-4">
        <div className="card-elevated p-5">
          <div className="flex gap-4">
            <Avatar src={p.user.avatarUrl} name={`${p.user.firstName} ${p.user.lastName}`} size="lg" />
            <div className="flex-1">
              <h1 className="text-2xl font-extrabold tracking-tight">{p.user.firstName} {p.user.lastName}</h1>
              <p className="flex items-center gap-1 text-sm font-semibold text-gray-700"><Star size={15} className="text-amber-400 fill-amber-400" />{p.averageRating ? `${p.averageRating.toFixed(1)} · ${p.reviewCount} ${p.reviewCount === 1 ? 'recensione' : 'recensioni'}` : 'Nuovo su Service to U'}</p>
            </div>
            <button type="button" aria-label="Scrivi un messaggio" onClick={() => router.push(`/messages/chat?u=${p.userId}&n=${encodeURIComponent(p.user.firstName)}`)} className="w-12 h-12 rounded-2xl bg-primary-50 text-primary-600 grid place-items-center"><MessageCircle /></button>
          </div>
          {p.bio && <p className="text-sm text-gray-600 mt-4">{p.bio}</p>}
        </div>

        <section className="card-elevated p-5 space-y-5">
          <div>
            <h2 className="font-bold mb-2">Cosa ti serve</h2>
            <div className="flex flex-wrap gap-2">{p.services.map((s: any) => <button type="button" key={s.serviceId} aria-pressed={s.serviceId === service} onClick={() => setService(s.serviceId)} className={chip(s.serviceId === service)}>{s.service.name} · {euro(s.customRate ?? p.hourlyRate ?? 0)}/ora</button>)}</div>
          </div>
          <div>
            <h2 className="font-bold mb-2">Per quanto</h2>
            <div className="flex flex-wrap gap-2">{[60, 90, 120, 180, 240].map((d) => <button type="button" key={d} aria-pressed={d === duration} onClick={() => setDuration(d)} className={chip(d === duration)}>{d / 60 === 1.5 ? '1 ora e mezza' : `${d / 60} ${d === 60 ? 'ora' : 'ore'}`}</button>)}</div>
          </div>
          <div>
            <h2 className="font-bold mb-2">Quando</h2>
            <div className="flex gap-2 overflow-x-auto pb-2 -mx-5 px-5">{days.map((d) => <button type="button" key={d.iso} aria-pressed={d.iso === day} onClick={() => setDay(d.iso)} className={chip(d.iso === day)}>{d.label}</button>)}</div>
            {day && !slots && <p className="text-sm text-gray-500 mt-3">Cerco gli orari liberi…</p>}
            {day && slots?.length === 0 && <p className="text-sm text-gray-500 mt-3">Nessun orario libero in questo giorno, prova un altro.</p>}
            {!!slots?.length && <div className="grid grid-cols-4 gap-2 mt-3">{slots.map((s) => <button type="button" key={s} aria-pressed={s === time} onClick={() => setTime(s)} className={clsx(chip(s === time), 'px-0 text-center')}>{s}</button>)}</div>}
          </div>
          <label className="block font-bold">Indirizzo
            <input className="input-field mt-2 font-normal" required minLength={5} maxLength={300} autoComplete="street-address" placeholder="Via, numero, citofono" value={address} onChange={(e) => setAddress(e.target.value)} />
            <span className="block text-xs font-normal text-gray-500 mt-1">Il professionista lo vede solo dopo aver accettato.</span>
          </label>
          <label className="block font-bold">Note <span className="font-normal text-gray-500">(facoltative)</span>
            <textarea className="input-field mt-2 font-normal" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
        </section>

        <section className="card-elevated p-5">
          <div className="flex justify-between items-baseline"><span className="font-bold">Totale</span><span className="text-3xl font-extrabold tracking-tight">{euro(total)}</span></div>
          <p className="flex gap-2 text-sm text-gray-600 mt-3"><Lock size={18} className="text-primary-600 flex-shrink-0" /><span>Paghi ora, ma i soldi restano <b>bloccati</b> finché non confermi che il lavoro è finito. Se la richiesta viene rifiutata tornano a te.</span></p>
          <p className="text-xs bg-amber-50 text-amber-800 rounded-xl px-3 py-2 mt-3">Versione di prova: il pagamento è simulato, non viene addebitato nulla.</p>
          <div className="mt-4 space-y-3"><ErrorBox>{error}</ErrorBox>
            <button className="btn-primary w-full" disabled={busy || !time || !service || !total}>{busy ? 'Un attimo…' : time ? `Paga e blocca ${euro(total)}` : 'Scegli giorno e ora'}</button></div>
        </section>

        {p.reviewsReceived.length > 0 && (
          <section className="card-elevated p-5"><h2 className="font-bold mb-3">Recensioni</h2>
            <ul className="space-y-4">{p.reviewsReceived.map((r: any) => <li key={r.id}><p className="text-sm font-semibold">{r.reviewer.firstName} {r.reviewer.lastName} · {'★'.repeat(r.rating)}</p>{r.comment && <p className="text-sm text-gray-600">{r.comment}</p>}</li>)}</ul></section>
        )}
      </div>
    </form>
  );
}

export default function ProfessionalPage() {
  return <Suspense fallback={<Waiting />}><Professional /></Suspense>;
}
