'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion, PanInfo, useMotionValue, useTransform } from 'framer-motion';
import { ArrowLeft, Heart, LayoutList, MapPin, RotateCcw, Star, X, Layers } from 'lucide-react';
import { Avatar } from '@/components/avatar';
import { Empty, ErrorBox, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth-context';
import { CATEGORIES, euro, km } from '@/lib/zones';

const Rating = ({ p }: { p: any }) => (
  <span className="flex items-center gap-1 text-sm font-semibold text-gray-700">
    <Star size={15} className="text-amber-400 fill-amber-400" />{p.averageRating ? `${p.averageRating} (${p.reviewCount})` : 'Nuovo'}
  </span>
);

function Card({ p, gradient, top, exit, onSwipe }: { p: any; gradient: string; top: boolean; exit: number; onSwipe: (yes: boolean) => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-16, 16]);
  const yes = useTransform(x, [20, 110], [0, 1]);
  const no = useTransform(x, [-110, -20], [1, 0]);
  return (
    <motion.div
      className="absolute inset-0 touch-pan-y" style={{ x, rotate, zIndex: top ? 2 : 1 }}
      drag={top ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.8}
      onDragEnd={(_: unknown, i: PanInfo) => { if (Math.abs(i.offset.x) > 110) onSwipe(i.offset.x > 0); }}
      initial={{ scale: 0.95 }} animate={{ scale: top ? 1 : 0.95 }} exit={{ x: exit * 420, opacity: 0, transition: { duration: 0.25 } }}
    >
      <div className="h-full bg-white rounded-[2rem] shadow-xl shadow-gray-300/40 border border-gray-100 overflow-hidden flex flex-col select-none">
        <motion.b style={{ opacity: yes }} className="absolute top-6 left-6 z-10 -rotate-12 bg-white text-emerald-600 border-4 border-emerald-600 rounded-xl px-3 text-3xl">SÌ</motion.b>
        <motion.b style={{ opacity: no }} className="absolute top-6 right-6 z-10 rotate-12 bg-white text-red-600 border-4 border-red-600 rounded-xl px-3 text-3xl">NO</motion.b>
        <div className={`bg-gradient-to-br ${gradient} h-[42%] grid place-items-center`}><Avatar src={p.avatarUrl} name={`${p.firstName} ${p.lastName}`} size="xl" /></div>
        <div className="p-5 flex-1 flex flex-col">
          <div className="flex justify-between items-start gap-3">
            <h2 className="text-2xl font-extrabold tracking-tight">{p.firstName} {p.lastName}</h2>
            <span className="text-xl font-extrabold text-primary-600 whitespace-nowrap">{euro(p.hourlyRate)}/ora</span>
          </div>
          <p className="font-semibold text-gray-700">{p.serviceName}</p>
          <div className="flex gap-4 mt-2"><Rating p={p} /><span className="flex items-center gap-1 text-sm text-gray-500"><MapPin size={15} />{p.zone ?? 'Milano'} · {km(p.distance)}</span></div>
          {p.bio && <p className="text-sm text-gray-600 mt-3 line-clamp-3">{p.bio}</p>}
        </div>
      </div>
    </motion.div>
  );
}

function Swipe() {
  const router = useRouter();
  const key = useSearchParams().get('c') ?? 'CLEANING';
  const cat = CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[0];
  const { user } = useRequireUser();
  const [list, setList] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [asList, setAsList] = useState(false);

  useEffect(() => {
    if (!user) return;
    api.searchProfessionals({ category: cat.key, latitude: user.latitude ?? 45.4642, longitude: user.longitude ?? 9.19 })
      .then(setList).catch((e) => setError(e.message));
  }, [user, cat.key]);

  const open = (p: any) => router.push(`/professional?id=${p.profileId}&s=${p.serviceId}`);
  const swipe = (yes: boolean) => {
    setDir(yes ? 1 : -1);
    if (yes) open(list![i]);
    else setI((n) => n + 1);
  };

  if (!user) return <Waiting />;
  const left = list?.slice(i, i + 2) ?? [];

  return (
    <div className="max-w-lg mx-auto px-5 pt-6 pb-28">
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => router.push('/')} aria-label="Indietro" className="p-2 -ml-2"><ArrowLeft /></button>
        <h1 className="font-extrabold text-xl">{cat.icon} {cat.label}</h1>
        <button onClick={() => setAsList(!asList)} aria-label={asList ? 'Vista a schede' : 'Vista a lista'} className="p-2 -mr-2 text-primary-600">{asList ? <Layers /> : <LayoutList />}</button>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {!list && !error && <Waiting />}
      {list?.length === 0 && <Empty icon="🔎" title="Ancora nessuno in zona" text="Stiamo cercando professionisti vicino a te. Riprova tra qualche giorno." />}
      {list && list.length > 0 && asList && (
        <div className="space-y-3">
          {list.map((p) => (
            <button key={p.profileId + p.serviceId} onClick={() => open(p)} className="card-elevated p-4 w-full flex gap-4 text-left">
              <Avatar src={p.avatarUrl} name={`${p.firstName} ${p.lastName}`} size="lg" />
              <span className="flex-1 min-w-0">
                <span className="flex justify-between gap-2"><b>{p.firstName} {p.lastName}</b><b className="text-primary-600">{euro(p.hourlyRate)}/ora</b></span>
                <span className="block text-sm text-gray-600">{p.serviceName}</span>
                <span className="flex gap-3 mt-1"><Rating p={p} /><span className="text-sm text-gray-500">{km(p.distance)}</span></span>
              </span>
            </button>
          ))}
        </div>
      )}
      {list && list.length > 0 && !asList && (left.length ? (
        <>
          <div className="relative h-[58vh] min-h-[400px] max-h-[560px]">
            <AnimatePresence custom={dir}>
              {[...left].reverse().map((p) => (
                <Card key={p.profileId + p.serviceId} p={p} gradient={cat.gradient} top={p === left[0]} exit={dir} onSwipe={swipe} />
              ))}
            </AnimatePresence>
          </div>
          <div className="flex justify-center gap-8 mt-6">
            <button onClick={() => swipe(false)} aria-label="No" className="w-16 h-16 rounded-full bg-white shadow-lg grid place-items-center text-red-500"><X size={30} /></button>
            <button onClick={() => swipe(true)} aria-label="Sì, vedi e prenota" className="w-16 h-16 rounded-full bg-white shadow-lg grid place-items-center text-emerald-600"><Heart size={28} className="fill-emerald-600" /></button>
          </div>
        </>
      ) : (
        <Empty icon="🏁" title="Li hai visti tutti" text="Nessuno faceva al caso tuo? Riguardali con calma."
          action={<button className="btn-primary inline-flex items-center gap-2" onClick={() => setI(0)}><RotateCcw size={18} /> Ricomincia</button>} />
      ))}
    </div>
  );
}

export default function SwipePage() {
  return <Suspense fallback={<Waiting />}><Swipe /></Suspense>;
}
