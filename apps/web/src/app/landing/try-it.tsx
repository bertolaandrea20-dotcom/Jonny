'use client';

import { useState } from 'react';
import { motion, PanInfo, useMotionValue, useTransform } from 'framer-motion';
import { clsx } from 'clsx';
import { Check, Heart, Lock, LockOpen, X } from 'lucide-react';
import { CATEGORIES } from '@/lib/zones';

const TROUBLES = [
  { who: 'Mamma', text: 'Sono sul treno. Tra 2 ore sono da te', cat: 0, job: 'Pulizia casa, 2 ore', price: 40 },
  { who: 'Capo', text: 'Call alle 9. Stavolta niente cane, vero?', cat: 2, job: 'Passeggiata col cane, 1 ora', price: 12 },
  { who: 'Giulia', text: 'Hanno anticipato l’esame. È venerdì', cat: 1, job: 'Ripetizioni, 2 ore', price: 40 },
  { who: 'Amore', text: 'Ho prenotato! Stasera alle 20, solo io e te', cat: 3, job: 'Babysitter, 3 ore', price: 36 },
];

function Trouble({ t, onSwipe }: { t: (typeof TROUBLES)[number]; onSwipe: (yes: boolean) => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-12, 12]);
  return (
    <motion.div drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.8} style={{ x, rotate }}
      onDragEnd={(_: unknown, i: PanInfo) => { if (Math.abs(i.offset.x) > 80) onSwipe(i.offset.x > 0); }}
      initial={{ scale: 0.94, y: 12 }} animate={{ scale: 1, y: 0 }} transition={{ duration: 0.25 }}
      className="bg-white rounded-3xl overflow-hidden touch-pan-y select-none cursor-grab active:cursor-grabbing">
      <img src={CATEGORIES[t.cat].img} alt="" draggable={false} className="w-full aspect-[5/4] object-cover" />
      <div className="p-6">
        <p className="font-bold text-soft">{t.who} scrive</p>
        <p className="text-2xl leading-tight font-extrabold tracking-tight mt-1 min-h-[2.5em]">{t.text}</p>
      </div>
    </motion.div>
  );
}

/** L'app in tre gesti: scegli, blocchi i soldi, li sblocchi. Tutto finto e dichiarato. */
export function TryIt() {
  const [i, setI] = useState(0);
  const [state, setState] = useState<'swipe' | 'locked' | 'free'>('swipe');
  const t = TROUBLES[i % TROUBLES.length];
  const swipe = (yes: boolean) => (yes ? setState('locked') : setI((n) => n + 1));
  const title = { swipe: 'Capita anche a te?', locked: `${t.price} € bloccati`, free: `${t.price} € sbloccati` }[state];
  const text = {
    swipe: 'Scorri il messaggio: a destra se è il tuo problema, a sinistra per il prossimo.',
    locked: 'Hai pagato, ma il professionista non ha ancora ricevuto niente. Aspettano che tu dica che è tutto a posto.',
    free: 'Solo adesso arrivano al professionista. Se qualcosa non andava, restavano fermi.',
  }[state];
  return (
    <section id="prova" className={clsx('transition-colors duration-500 px-5 lg:px-8 py-20 lg:py-32', state === 'swipe' ? 'bg-primary-200' : state === 'locked' ? 'bg-primary-500' : 'bg-yes text-white')}>
      <div className="max-w-[1320px] mx-auto grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7" aria-live="polite">
          <h2 className="text-[clamp(2.6rem,8.4vw,7.75rem)] font-extrabold leading-[0.92] tracking-[-0.05em]">{title}</h2>
          <p className="text-lg lg:text-2xl leading-snug mt-5 max-w-[34ch]">{text}</p>
        </div>
        <div className="lg:col-span-5 w-full max-w-[420px] mx-auto">
          {state === 'swipe' ? (
            <>
              <Trouble key={i} t={t} onSwipe={swipe} />
              <div className="grid grid-cols-2 gap-3 mt-4">
                <button className="btn bg-white text-ink" onClick={() => swipe(false)}><X size={22} strokeWidth={2.8} aria-hidden />Non è il mio</button>
                <button className="btn-yes" onClick={() => swipe(true)}><Heart size={20} className="fill-white" aria-hidden />Sì, aiuto</button>
              </div>
            </>
          ) : (
            <div className="bg-white text-ink rounded-3xl p-6 enter" key={state}>
              {state === 'locked' ? <Lock size={72} strokeWidth={2.4} aria-hidden /> : <LockOpen size={72} strokeWidth={2.4} className="text-yes" aria-hidden />}
              <p className="text-2xl font-extrabold tracking-tight mt-5">{t.job}</p>
              <ul className="mt-4 space-y-2 text-lg">
                {['Prenotato', 'Soldi bloccati', ...(state === 'free' ? ['Lavoro concluso', 'Soldi sbloccati'] : [])].map((s) => <li key={s} className="flex items-center gap-3"><span className="w-7 h-7 rounded-full bg-yes text-white grid place-items-center"><Check size={18} strokeWidth={3} aria-hidden /></span>{s}</li>)}
              </ul>
              {state === 'locked'
                ? <button className="btn-yes w-full mt-6" onClick={() => setState('free')}>Il lavoro è finito, sblocca</button>
                : <div className="grid gap-2 mt-6"><a href="#lista" className="btn-primary">Avvisami al lancio</a><button className="btn-secondary" onClick={() => { setState('swipe'); setI((n) => n + 1); }}>Prova un altro problema</button></div>}
            </div>
          )}
          <p className="mt-4 text-base">Dimostrazione con prezzi di esempio.</p>
        </div>
      </div>
    </section>
  );
}
