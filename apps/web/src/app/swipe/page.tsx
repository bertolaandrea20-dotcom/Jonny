'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion, PanInfo, useMotionValue, useTransform } from 'framer-motion';
import { ArrowLeft, Heart, LayoutList, Layers, Star, Undo2, X } from 'lucide-react';
import { Avatar } from '@/components/avatar';
import { Empty, ErrorBox, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { categoryOf, dayName, euro, km, store, zoneData, ZONES } from '@/lib/zones';

type Pro = { profileId: string; firstName: string; lastName: string; avatarUrl?: string; bio?: string; zone?: string; distance: number; averageRating?: number; reviewCount: number; nextFree: string; price: number; services: string[]; serviceId?: string };

/** Una scheda per persona, anche se offre più servizi della stessa categoria. */
function perPerson(rows: any[]): Pro[] {
  const map = new Map<string, Pro>();
  for (const r of rows) {
    const p = map.get(r.profileId);
    if (p) {
      p.services.push(r.serviceName);
      p.price = Math.min(p.price, r.hourlyRate);
      p.serviceId = undefined;
    } else map.set(r.profileId, { ...r, price: r.hourlyRate, services: [r.serviceName] });
  }
  return [...map.values()];
}

const Rating = ({ p }: { p: Pro }) => p.averageRating
  ? <span className="inline-flex items-center gap-1 font-bold"><Star size={16} className="fill-ink" aria-hidden />{p.averageRating.toLocaleString('it-IT')} <span className="font-normal text-soft">({p.reviewCount})</span></span>
  : <span className="font-semibold text-soft">Nuovo</span>;
const Price = ({ p }: { p: Pro }) => <span className="whitespace-nowrap font-extrabold">{p.services.length > 1 && <span className="font-semibold text-soft text-base">da </span>}{euro(p.price)}<span className="font-semibold text-soft text-base"> l’ora</span></span>;

function Card({ p, img, top, dir, onSwipe }: { p: Pro; img: string; top: boolean; dir: number; onSwipe: (yes: boolean) => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-14, 14]);
  const yes = useTransform(x, [20, 100], [0, 1]);
  const no = useTransform(x, [-100, -20], [1, 0]);
  return (
    <motion.article
      aria-hidden={!top} className="absolute inset-0 touch-pan-y select-none cursor-grab active:cursor-grabbing" style={{ x, rotate, zIndex: top ? 2 : 1 }}
      drag={top ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.8}
      onDragEnd={(_: unknown, i: PanInfo) => { if (Math.abs(i.offset.x) > 90 || Math.abs(i.velocity.x) > 600) onSwipe(i.offset.x > 0); }}
      initial={{ scale: 0.94 }} animate={{ scale: top ? 1 : 0.94 }} exit={{ x: dir * 440, opacity: 0, transition: { duration: 0.22 } }}
    >
      <div className="h-full bg-white rounded-3xl overflow-hidden flex flex-col">
        <div className="relative flex-1 min-h-0">
          <img src={p.avatarUrl ?? img} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
          <motion.b style={{ opacity: yes }} className="absolute top-5 left-5 -rotate-6 bg-yes text-white rounded-2xl px-4 py-1 text-4xl font-extrabold">Sì</motion.b>
          <motion.b style={{ opacity: no }} className="absolute top-5 right-5 rotate-6 bg-ink text-white rounded-2xl px-4 py-1 text-4xl font-extrabold">No</motion.b>
        </div>
        <div className="p-5">
          <div className="flex justify-between items-baseline gap-3 text-2xl"><h2 className="font-extrabold">{p.firstName} {p.lastName}</h2><Price p={p} /></div>
          <p className="mt-1 font-semibold">{p.services.join(', ')}</p>
          <p className="flex gap-3 mt-1"><Rating p={p} /><span className="text-soft">{p.zone ?? 'Milano'}, {km(p.distance)}</span></p>
          {p.bio && <p className="mt-2 line-clamp-2 text-soft">{p.bio}</p>}
          <p className="inline-block bg-yes-soft text-yes font-bold rounded-full px-3.5 py-1.5 mt-3">Primo posto libero: {dayName(p.nextFree)}</p>
        </div>
      </div>
    </motion.article>
  );
}

function Swipe() {
  const router = useRouter();
  const cat = categoryOf(useSearchParams().get('c') ?? '');
  const { user, loading } = useAuth();
  const [zone, setZone] = useState('');
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [asList, setAsList] = useState(false);

  useEffect(() => {
    if (!loading) setZone(store.get('zone') || user?.address || 'Centro');
  }, [loading, user]);

  useEffect(() => {
    const at = zoneData(zone);
    if (!at) { if (zone) setZone('Centro'); return; }
    let live = true;
    setRows(null); setError(''); setI(0);
    api.searchProfessionals({ category: cat.key, ...at }).then((r) => live && setRows(r)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [zone, cat.key]);

  const list = useMemo(() => rows && perPerson(rows), [rows]);
  const open = (p: Pro) => router.push(`/professional?id=${p.profileId}${p.serviceId ? `&s=${p.serviceId}` : ''}&c=${cat.key}`);
  const swipe = (yes: boolean) => {
    setDir(yes ? 1 : -1);
    if (yes) open(list![i]);
    else setI((n) => n + 1);
  };
  const left = list?.slice(i, i + 2) ?? [];

  return (
    <div className="page !pb-24 pt-4 flex flex-col min-h-[100dvh]">
      <div className="flex items-center gap-1 mb-3">
        <button onClick={() => router.push('/')} aria-label="Torna ai servizi" className="w-11 h-11 -ml-2 grid place-items-center"><ArrowLeft /></button>
        <h1 className="font-extrabold text-2xl flex-1">{cat.label}</h1>
        <label className="sr-only" htmlFor="zone">Vicino a</label>
        <select id="zone" value={zone} onChange={(e) => { setZone(e.target.value); store.set('zone', e.target.value, true); }} className="bg-white font-bold rounded-full h-11 px-4 max-w-[150px]">
          {ZONES.map(([z]) => <option key={z}>{z}</option>)}
        </select>
        <button onClick={() => setAsList(!asList)} aria-label={asList ? 'Mostra una scheda alla volta' : 'Mostra tutti in elenco'} className="w-11 h-11 -mr-2 grid place-items-center">{asList ? <Layers /> : <LayoutList />}</button>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {!list && !error && <div className="flex-1 max-h-[600px] rounded-3xl bg-tone animate-pulse" role="status" aria-label="Cerco chi è libero" />}
      {list?.length === 0 && <Empty img={cat.img} title={`Nessuno libero vicino a ${zone}`} text="Prova un’altra zona di Milano dal menu in alto." action={<button className="btn-secondary w-full" onClick={() => router.push('/')}>Cerca un altro servizio</button>} />}
      {!!list?.length && asList && (
        <ul className="space-y-3">
          {list.map((p) => (
            <li key={p.profileId}><button onClick={() => open(p)} className="bg-white rounded-3xl p-4 w-full flex gap-4 text-left active:scale-[0.98] transition-transform">
              <Avatar src={p.avatarUrl} name={p.firstName} size="lg" />
              <span className="flex-1 min-w-0">
                <span className="flex justify-between items-baseline gap-2 text-lg"><b className="font-extrabold">{p.firstName} {p.lastName}</b><Price p={p} /></span>
                <span className="block">{p.services.join(', ')}</span>
                <span className="flex flex-wrap gap-x-3"><Rating p={p} /><span className="text-soft">{km(p.distance)}</span><span className="font-bold text-yes">Libero {dayName(p.nextFree)}</span></span>
              </span>
            </button></li>
          ))}
        </ul>
      )}
      {!!list?.length && !asList && (left.length ? (
        <>
          <div className="relative flex-1 min-h-[380px] max-h-[600px]">
            <AnimatePresence custom={dir}>
              {[...left].reverse().map((p) => <Card key={p.profileId} p={p} img={cat.img} top={p === left[0]} dir={dir} onSwipe={swipe} />)}
            </AnimatePresence>
          </div>
          <div className="flex justify-center items-center gap-5 mt-4">
            <button onClick={() => swipe(false)} aria-label="No, il prossimo" className="w-16 h-16 rounded-full bg-white grid place-items-center active:scale-90 transition-transform"><X size={30} strokeWidth={2.6} /></button>
            <button onClick={() => setI((n) => n - 1)} disabled={!i} aria-label="Torna al precedente" className="w-12 h-12 rounded-full bg-tone grid place-items-center disabled:opacity-30 active:scale-90 transition-transform"><Undo2 size={22} /></button>
            <button onClick={() => swipe(true)} aria-label="Sì, guarda gli orari" className="w-16 h-16 rounded-full bg-yes text-white grid place-items-center active:scale-90 transition-transform"><Heart size={28} className="fill-white" /></button>
          </div>
        </>
      ) : (
        <Empty img={cat.img} title="Li hai visti tutti" text="Riguardali con calma in elenco, oppure ricomincia."
          action={<div className="grid gap-2"><button className="btn-primary" onClick={() => { setAsList(true); setI(0); }}>Mostra l’elenco</button><button className="btn-secondary" onClick={() => setI(0)}>Ricomincia</button></div>} />
      ))}
    </div>
  );
}

export default function SwipePage() {
  return <Suspense fallback={<Waiting />}><Swipe /></Suspense>;
}
