'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { clsx } from 'clsx';
import { Pause, Play, X } from 'lucide-react';
import { Reveal } from '@/components/reveal';
import { TryIt } from './try-it';

// Indirizzo della Web App di Google Apps Script che scrive nel foglio "Iscritti".
// Istruzioni e codice: apps/web/WAITLIST.md
// Finché è vuoto il modulo mostra un errore: nessuno deve credere di essersi iscritto se non è vero.
const GOOGLE_SCRIPT_URL = '';
const A = '/Jonny';

const SERVICES = ['Pulizie', 'Ripetizioni', 'Pet sitting', 'Babysitter', 'Cura della persona', 'Altro'];

const STORIES = [
  { id: 'capo', title: 'Call alle 9, cane in salotto' },
  { id: 'esame', title: 'L’esame è venerdì' },
  { id: 'cena', title: 'Cena per due, più due bambini' },
  { id: 'condominio', title: 'Chiedere al gruppo condominio' },
];

const CATALOG = [
  { name: 'Pulizie', img: 'pulizie', items: ['Pulizia casa', 'Pulizia a fondo', 'Stiro'] },
  { name: 'Ripetizioni', img: 'ripetizioni', items: ['Matematica', 'Inglese', 'Scienze'] },
  { name: 'Pet sitting', img: 'pet', items: ['Passeggiata col cane', 'Pet sitting a casa'] },
  { name: 'Babysitter', img: 'babysitter', items: ['Babysitter', 'Doposcuola'] },
];

const FAQS = [
  ['È già attivo?', 'Non ancora. Lo stiamo costruendo e partiamo da Milano. Se ti registri ti scriviamo il giorno in cui apriamo.'],
  ['Quanto costa?', 'Registrarsi è gratis. Il prezzo di ogni lavoro lo decide il professionista e lo vedi prima di prenotare. La commissione sarà comunicata prima del lancio.'],
  ['E se il lavoro va male?', 'Non sblocchi i soldi e segnali il problema. Restano fermi finché non si risolve.'],
  ['Vivo fuori Milano', 'Registrati lo stesso e scrivi la tua città: ci aiuti a scegliere la prossima.'],
  ['Cosa fate con i miei dati?', 'Ti avvisiamo del lancio e contiamo quali servizi servono di più. Li cancelliamo quando vuoi.'],
];

/** Video muto in ciclo, con il bottone per fermarlo. */
function Loop({ id, label, className }: { id: string; label: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) ref.current?.play().catch(() => {}); }, []);
  return (
    <div className={clsx('relative overflow-hidden bg-ink', className)}>
      <video ref={ref} src={`${A}/video/${id}.mp4`} poster={`${A}/img/v-${id}.jpg`} muted loop playsInline preload="metadata" aria-label={label} onPlay={() => setOn(true)} onPause={() => setOn(false)} className="w-full h-full object-cover object-top" />
      <button onClick={() => (on ? ref.current?.pause() : ref.current?.play())} aria-label={on ? 'Ferma il video' : 'Avvia il video'} className="absolute bottom-4 right-4 w-11 h-11 rounded-full bg-white text-ink grid place-items-center active:scale-90 transition-transform">{on ? <Pause size={18} className="fill-ink" /> : <Play size={18} className="fill-ink ml-0.5" />}</button>
    </div>
  );
}

function Player({ id, onClose }: { id: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label="Video" className="m-auto bg-transparent backdrop:bg-ink/90 max-w-none max-h-none">
      <video src={`${A}/video/${id}.mp4`} poster={`${A}/img/v-${id}.jpg`} controls autoPlay playsInline className="h-[min(86dvh,160vw)] aspect-[9/16] rounded-3xl" />
      <button onClick={onClose} aria-label="Chiudi il video" className="absolute top-3 right-3 w-12 h-12 rounded-full bg-white text-ink grid place-items-center"><X /></button>
    </dialog>
  );
}

function Waitlist({ role, setRole }: { role: string; setRole: (r: string) => void }) {
  const [f, setF] = useState({ name: '', email: '', service: '', zone: '' });
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('sending');
    setError('');
    try {
      if (!GOOGLE_SCRIPT_URL) throw new Error('waitlist not configured');
      const params = new URLSearchParams(window.location.search);
      // text/plain evita la richiesta preliminare CORS, che Apps Script non gestisce.
      const res = await fetch(GOOGLE_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...f, role, source: params.get('utm_source') || 'diretto', video: params.get('utm_content') || '' }),
      });
      if ((await res.json()).result !== 'ok') throw new Error('not saved');
      setState('done');
    } catch {
      setError('Non siamo riusciti a salvarti in lista. Riprova tra qualche minuto.');
      setState('idle');
    }
  };

  if (state === 'done') return (
    <div className="bg-white text-ink rounded-3xl p-8 enter" role="status">
      <h3 className="text-4xl font-extrabold">Ci sei, {f.name.split(' ')[0]}</h3>
      <p className="text-lg mt-3">Ti scriviamo a {f.email} il giorno in cui apriamo. Nient’altro.</p>
    </div>
  );
  return (
    <form onSubmit={submit} className="bg-white text-ink rounded-3xl p-6 space-y-5">
      <div className="grid grid-cols-2 gap-1 bg-ground rounded-2xl p-1" role="group" aria-label="Chi sei">
        {[['CLIENT', 'Cerco aiuto'], ['PROFESSIONAL', 'Offro un servizio']].map(([k, l]) => <button type="button" key={k} aria-pressed={role === k} onClick={() => setRole(k)} className="chip !px-1">{l}</button>)}
      </div>
      <label className="block font-bold">Nome<input className="input-field mt-2 font-normal" autoComplete="given-name" required value={f.name} onChange={set('name')} /></label>
      <label className="block font-bold">Email<input className="input-field mt-2 font-normal" type="email" autoComplete="email" required value={f.email} onChange={set('email')} /></label>
      <label className="block font-bold">{role === 'CLIENT' ? 'Cosa ti serve di più?' : 'Cosa offri?'}
        <select className="input-field mt-2 font-normal" required value={f.service} onChange={set('service')}><option value="" disabled>Scegli un servizio</option>{SERVICES.map((x) => <option key={x}>{x}</option>)}</select>
      </label>
      <label className="block font-bold">Quartiere o città <span className="font-normal text-soft">Facoltativo</span><input className="input-field mt-2 font-normal" value={f.zone} onChange={set('zone')} /></label>
      <label className="flex gap-3 items-start"><input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="w-6 h-6 accent-ink flex-shrink-0" /><span>Avvisatemi del lancio via email. Ho letto l’<Link href="/privacy" className="link">informativa privacy</Link>.</span></label>
      {error && <p role="alert" className="bg-primary-100 text-primary-900 font-semibold px-4 py-3 rounded-2xl">{error}</p>}
      <button className="btn-primary w-full" disabled={state === 'sending'}>{state === 'sending' ? 'Un attimo…' : 'Avvisami al lancio'}</button>
    </form>
  );
}

const wrap = 'max-w-[1320px] mx-auto px-5 lg:px-8';
const big = 'text-[clamp(2.75rem,8.4vw,7.75rem)] font-extrabold leading-[0.92] tracking-[-0.05em]';

export default function LandingPage() {
  const [role, setRole] = useState('CLIENT');
  const [story, setStory] = useState<string | null>(null);

  return (
    <div className="bg-white text-ink overflow-x-clip">
      <header className="bg-primary-500 relative">
        <nav className={clsx(wrap, 'flex items-center justify-between h-20')} aria-label="Principale">
          <span className="text-xl font-extrabold tracking-tight">Service to U</span>
          <span className="flex gap-7 font-bold"><a href="#prova" className="hidden md:inline hover:underline underline-offset-4 decoration-2">Prova</a><a href="#servizi" className="hidden md:inline hover:underline underline-offset-4 decoration-2">Servizi</a><a href="#professionisti" className="hover:underline underline-offset-4 decoration-2">Professionisti</a></span>
        </nav>
        <div className={clsx(wrap, 'relative lg:h-[max(560px,calc(100svh-5rem))] lg:flex lg:flex-col lg:justify-between lg:pb-10')}>
          <h1 className="text-[16.2vw] lg:text-[min(14.4vw,34svh)] font-extrabold leading-[0.82] tracking-[-0.065em] pt-4 lg:pt-6 relative">Consideralo<br />fatto.</h1>
          <div className="mt-8 lg:mt-0 max-w-[560px] relative z-10">
            <p className="text-2xl lg:text-3xl leading-[1.15] font-extrabold tracking-[-0.03em]">I soldi si sbloccano solo a lavoro finito.</p>
            <p className="text-lg lg:text-xl leading-snug mt-3">Pulizie, ripetizioni, pet sitting e babysitter. Scegli con uno swipe. Presto a Milano.</p>
            <a href="#lista" className="btn-primary text-lg mt-6 w-full sm:w-auto !px-9 !min-h-[60px]">Avvisami al lancio</a>
          </div>
          <div className="mt-9 h-[420px] lg:h-auto lg:mt-0 lg:absolute lg:right-8 lg:bottom-0 lg:translate-y-16 lg:w-[min(24vw,360px)] z-10 lg:rotate-[5deg]"><Loop id="mamma" label="Un telefono riceve il messaggio: sorpresa, sono sul treno, tra 2 ore sono da te" className="w-full h-full lg:h-auto lg:aspect-[3/4.6] rounded-t-[36px] lg:rounded-[36px] shutter" /></div>
        </div>
      </header>

      <TryIt />

      <section className="bg-ink text-white py-20 lg:py-32">
        <div className={wrap}>
          <Reveal><h2 className={big}>Ti suona familiare?</h2></Reveal>
          <Reveal delay={80}><p className="text-lg lg:text-2xl mt-5 max-w-[36ch]">Quattro messaggi inventati, mezzo minuto l’uno. Meglio con l’audio.</p></Reveal>
          <ul className="grid grid-cols-2 lg:grid-cols-12 gap-3 lg:gap-5 mt-10 lg:mt-16 items-end">
            {STORIES.map((s, i) => (
              <li key={s.id} className={['lg:col-span-4', 'lg:col-span-3', 'lg:col-span-3', 'lg:col-span-2'][i]}>
                <Reveal delay={i * 80}>
                  <button onClick={() => setStory(s.id)} className="group block w-full text-left">
                    <span className="block relative overflow-hidden rounded-3xl aspect-[3/4.4]"><img src={`${A}/img/v-${s.id}.jpg`} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" /><span className="absolute bottom-3 left-3 w-12 h-12 rounded-full bg-white text-ink grid place-items-center group-active:scale-90 transition-transform"><Play size={20} className="fill-ink ml-0.5" aria-hidden /></span></span>
                    <span className="block font-extrabold tracking-tight text-lg lg:text-2xl leading-tight mt-3 min-h-[2.5em]">{s.title}</span>
                  </button>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="servizi" className="bg-ground py-20 lg:py-32">
        <div className={wrap}>
          <Reveal><h2 className={big}>Cosa puoi chiedere</h2></Reveal>
          <div className="grid lg:grid-cols-12 gap-3 lg:gap-5 mt-10 lg:mt-16">
            {CATALOG.map((c, i) => (
              <Reveal key={c.name} delay={i % 2 * 80} className={['lg:col-span-7', 'lg:col-span-5', 'lg:col-span-5', 'lg:col-span-7'][i]}>
                <div className="bg-white rounded-3xl overflow-hidden grid grid-cols-[42%_1fr] h-full min-h-[210px] lg:min-h-[340px]">
                  <img src={`${A}/img/${c.img}.jpg`} alt="" loading="lazy" className="w-full h-full object-cover" />
                  <div className="p-5 lg:p-8 flex flex-col justify-between gap-6"><h3 className="text-2xl lg:text-5xl font-extrabold leading-none">{c.name}</h3><ul className="text-[17px] lg:text-xl space-y-1">{c.items.map((x) => <li key={x}>{x}</li>)}</ul></div>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal><p className="text-lg lg:text-2xl font-bold mt-8 max-w-[44ch]">Il prezzo orario lo decide chi lavora. Tu lo vedi prima di prenotare.</p></Reveal>
        </div>
      </section>

      <section id="professionisti" className="bg-primary-500">
        <div className={clsx(wrap, 'grid lg:grid-cols-12 gap-8 items-end pt-20 lg:pt-28')}>
          <div className="lg:col-span-7 lg:pb-28">
            <Reveal><h2 className={big}>Lavori tu? Decidi tu</h2></Reveal>
            <Reveal delay={80}><ul className="text-xl lg:text-3xl font-bold tracking-tight mt-8 space-y-3"><li>I prezzi li fai tu.</li><li>Gli orari anche.</li><li>I soldi sono già bloccati prima che tu esca di casa.</li></ul></Reveal>
            <Reveal delay={160}><a href="#lista" onClick={() => setRole('PROFESSIONAL')} className="btn-primary text-lg mt-9 w-full sm:w-auto !px-9 !min-h-[60px]">Iscrivimi come professionista</a></Reveal>
          </div>
          <Loop id="professionisti" label="L’app dal lato del professionista: prezzi, orari e richieste" className="lg:col-span-4 lg:col-start-9 h-[440px] lg:h-[640px] rounded-t-[36px]" />
        </div>
      </section>

      <section>
        <div className="bg-butter"><div className={clsx(wrap, 'pt-24 lg:pt-48 pb-8 lg:pb-12')}><h2 className={big}>Domande giuste</h2></div></div>
        {FAQS.map(([q, a], i) => (
          <div key={q} className={i % 2 ? 'bg-ground' : 'bg-white'}><div className={clsx(wrap, 'grid lg:grid-cols-12 gap-3 lg:gap-5 py-9 lg:py-14')}><h3 className="lg:col-span-5 text-2xl lg:text-3xl font-extrabold leading-tight">{q}</h3><p className="lg:col-span-6 lg:col-start-7 text-[17px] lg:text-xl leading-relaxed">{a}</p></div></div>
        ))}
      </section>

      <section id="lista" className="bg-yes text-white py-20 lg:py-28">
        <div className={clsx(wrap, 'grid lg:grid-cols-12 gap-10 lg:items-end')}>
          <div className="lg:col-span-6"><Reveal><h2 className={big}>Entra per primo</h2></Reveal><Reveal delay={80}><p className="text-lg lg:text-2xl mt-5 max-w-[32ch]">Una sola email, il giorno in cui apriamo a Milano.</p></Reveal></div>
          <div className="lg:col-span-5 lg:col-start-8"><Waitlist role={role} setRole={setRole} /></div>
        </div>
      </section>

      <footer className="bg-ink text-white overflow-hidden">
        <div className={clsx(wrap, 'pt-14 flex flex-wrap gap-x-8 gap-y-2 justify-between')}><p>Service to U è un progetto in fase di sviluppo, a Milano.</p><Link href="/privacy" className="link">Privacy</Link></div>
        <p aria-hidden className="text-[clamp(4rem,17.6vw,20rem)] font-extrabold leading-none tracking-[-0.065em] whitespace-nowrap px-5 lg:px-8 mt-10 -mb-[0.2em] text-primary-500">Service to U</p>
      </footer>
      {story && <Player id={story} onClose={() => setStory(null)} />}
    </div>
  );
}
