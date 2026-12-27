'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Star, TrendingUp, Euro, Users, Clock,
  CheckCircle2, ChevronDown, ChevronUp, ArrowRight, Sparkles,
  Calendar,
} from 'lucide-react';

// Indirizzo della Web App di Google Apps Script che scrive nel foglio "Iscritti".
// Istruzioni e codice: apps/web/WAITLIST.md
// Finché è vuoto il modulo mostra un errore: nessuno deve credere di essersi iscritto se non è vero.
const GOOGLE_SCRIPT_URL = '';

const SERVICES = ['Pulizie', 'Ripetizioni', 'Pet sitting', 'Babysitting', 'Cura della persona', 'Altro'];

const FEATURES_CLIENT = [
  { icon: Search, title: 'Scegli', desc: 'Scorri i profili con uno swipe o guarda la lista' },
  { icon: Calendar, title: 'Prenota', desc: 'Giorno e ora li decidi tu, a casa tua' },
  { icon: Euro, title: 'Prezzi chiari', desc: 'Vedi quanto costa prima di prenotare' },
  { icon: Star, title: 'Recensioni', desc: 'Scegli in base a chi ha già provato' },
];

const FEATURES_PRO = [
  { icon: Users, title: 'Clienti', desc: 'Ricevi richieste dalla tua zona' },
  { icon: Clock, title: 'I tuoi orari', desc: 'Lavori solo quando sei disponibile' },
  { icon: Euro, title: 'I tuoi prezzi', desc: 'Le tariffe le decidi tu' },
  { icon: TrendingUp, title: 'Il tuo profilo', desc: 'Foto, lavori fatti e recensioni in un posto solo' },
];

const STEPS = [
  { num: '01', title: 'Registrati', desc: 'Nome, email e servizio che ti interessa. Trenta secondi.', icon: '✍️' },
  { num: '02', title: 'Ti avvisiamo', desc: 'Appena siamo live a Milano ricevi una email.', icon: '📬' },
  { num: '03', title: 'Entri per primo', desc: 'Chi è in lista prova Service to U prima degli altri.', icon: '🚪' },
];

const FAQS = [
  { q: 'Service to U è già attivo?', a: 'Non ancora. Lo stiamo costruendo e vogliamo capire quali servizi servono di più.' },
  { q: 'Registrarsi costa qualcosa?', a: 'No. La registrazione è gratuita e non ti impegna a nulla. Prezzi e commissioni saranno comunicati prima del lancio.' },
  { q: 'In quale città partite?', a: 'Vogliamo partire da Milano. Se vivi altrove registrati lo stesso: ci aiuti a scegliere la prossima città.' },
  { q: 'Cosa fate con i miei dati?', a: 'Li usiamo per avvisarti del lancio e capire quali servizi interessano. Puoi chiedere la cancellazione quando vuoi.' },
];

const CATEGORIES = [
  { icon: '🧹', name: 'Pulizie' },
  { icon: '📚', name: 'Ripetizioni' },
  { icon: '💆', name: 'Benessere' },
  { icon: '👶', name: 'Babysitting' },
  { icon: '🐾', name: 'Pet Sitting' },
  { icon: '💇', name: 'Parrucchiere' },
];

export default function LandingPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('CLIENT');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [service, setService] = useState('');
  const [zone, setZone] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !name || !service || !consent) return;

    setSubmitting(true);
    setError('');

    try {
      if (!GOOGLE_SCRIPT_URL) throw new Error('waitlist not configured');
      const params = new URLSearchParams(window.location.search);
      // text/plain evita la richiesta preliminare CORS, che Apps Script non gestisce.
      const res = await fetch(GOOGLE_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          name, email, role, service, zone,
          source: params.get('utm_source') || 'diretto',
          video: params.get('utm_content') || '',
        }),
      });
      const data = await res.json();
      if (data.result !== 'ok') throw new Error('not saved');
      setSubmitted(true);
    } catch {
      setError('Registrazione non riuscita. Riprova tra poco.');
    } finally {
      setSubmitting(false);
    }
  };

  const scrollToForm = () => {
    document.getElementById('waitlist-form')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-white">
      {/* ─── HERO ─── */}
      <section className="relative overflow-hidden">
        <div className="bg-gradient-to-br from-primary-500 via-primary-400 to-orange-400 px-5 pt-14 pb-20 rounded-b-[3rem]">
          {/* Floating decorative elements */}
          <div className="absolute top-8 right-8 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
          <div className="absolute bottom-12 left-4 w-24 h-24 bg-white/10 rounded-full blur-xl" />

          <div className="max-w-lg mx-auto relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="text-center"
            >
              <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-1.5 rounded-full mb-6">
                <Sparkles size={14} className="text-white" />
                <span className="text-white/90 text-xs font-semibold">Presto a Milano</span>
              </div>

              <h1 className="text-4xl font-extrabold text-white tracking-tight leading-tight">
                Service to U
              </h1>
              <p className="text-lg text-white/90 mt-3 font-medium leading-relaxed">
                Hai un problema in casa?<br />Fai swipe, arriva chi lo risolve.
              </p>
              <p className="text-sm text-white/70 mt-2 max-w-xs mx-auto">
                Pulizie, ripetizioni, pet sitting, babysitting. Registrati e ti avvisiamo appena siamo live.
              </p>

              <div className="flex gap-3 justify-center mt-8">
                <button
                  onClick={scrollToForm}
                  className="bg-white text-primary-600 font-bold px-6 py-3.5 rounded-2xl shadow-lg shadow-primary-800/20 active:scale-[0.97] transition-transform text-sm flex items-center gap-2"
                >
                  Avvisami al lancio
                  <ArrowRight size={16} />
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ─── CATEGORIES ─── */}
      <section className="px-5 -mt-8 relative z-20">
        <div className="max-w-lg mx-auto">
          <div className="bg-white rounded-3xl shadow-lg shadow-gray-200/60 border border-gray-100/50 p-5">
            <div className="grid grid-cols-3 gap-3">
              {CATEGORIES.map((cat) => (
                <div key={cat.name} className="text-center">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-50 to-orange-50 flex items-center justify-center mx-auto mb-1.5">
                    <span className="text-xl">{cat.icon}</span>
                  </div>
                  <p className="text-xs font-medium text-gray-600">{cat.name}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── FEATURES: CLIENT ─── */}
      <section className="px-5 mt-12">
        <div className="max-w-lg mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <p className="text-xs font-bold text-primary-500 uppercase tracking-widest mb-2">Per i clienti</p>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Trova chi ti serve, subito</h2>
          </motion.div>

          <div className="grid grid-cols-2 gap-3">
            {FEATURES_CLIENT.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm"
              >
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-100 to-orange-100 flex items-center justify-center mb-3">
                  <f.icon size={18} className="text-primary-600" />
                </div>
                <h3 className="font-bold text-sm text-gray-900">{f.title}</h3>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FEATURES: PRO ─── */}
      <section className="px-5 mt-12">
        <div className="max-w-lg mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <p className="text-xs font-bold text-accent-500 uppercase tracking-widest mb-2">Per i professionisti</p>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Fai crescere la tua attività</h2>
          </motion.div>

          <div className="grid grid-cols-2 gap-3">
            {FEATURES_PRO.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm"
              >
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-100 to-yellow-100 flex items-center justify-center mb-3">
                  <f.icon size={18} className="text-amber-600" />
                </div>
                <h3 className="font-bold text-sm text-gray-900">{f.title}</h3>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── COME FUNZIONA ─── */}
      <section className="px-5 mt-12">
        <div className="max-w-lg mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-2xl font-bold text-gray-900 text-center mb-8">Come funziona</h2>
          </motion.div>

          <div className="space-y-4">
            {STEPS.map((step, i) => (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.12 }}
                className="flex items-start gap-4 p-4 rounded-2xl bg-gray-50/80 border border-gray-100"
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-500 to-orange-400 flex items-center justify-center flex-shrink-0 shadow-md shadow-primary-200/50">
                  <span className="text-xl">{step.icon}</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-primary-400">{step.num}</span>
                    <h3 className="font-bold text-sm text-gray-900">{step.title}</h3>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">{step.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── WAITLIST FORM ─── */}
      <section id="waitlist-form" className="px-5 mt-14 mb-4">
        <div className="max-w-lg mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="bg-gradient-to-br from-primary-500 via-primary-400 to-orange-400 rounded-3xl p-6 shadow-xl shadow-primary-200/40"
          >
            <AnimatePresence mode="wait">
              {!submitted ? (
                <motion.div
                  key="form"
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <div className="text-center mb-6">
                    <h2 className="text-xl font-extrabold text-white">Registrati, ti avvisiamo appena siamo live</h2>
                    <p className="text-sm text-white/80 mt-1">
                      Trenta secondi. Una email al lancio, niente spam.
                    </p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-3">
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Il tuo nome"
                      required
                      className="w-full px-4 py-3.5 rounded-2xl bg-white/95 text-gray-900 placeholder-gray-400 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-white/50"
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="La tua email"
                      required
                      className="w-full px-4 py-3.5 rounded-2xl bg-white/95 text-gray-900 placeholder-gray-400 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-white/50"
                    />
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full px-4 py-3.5 rounded-2xl bg-white/95 text-gray-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-white/50 appearance-none"
                    >
                      <option value="CLIENT">Sono un cliente</option>
                      <option value="PROFESSIONAL">Sono un professionista</option>
                    </select>
                    <select
                      value={service}
                      onChange={(e) => setService(e.target.value)}
                      required
                      aria-label="Servizio che ti interessa"
                      className="w-full px-4 py-3.5 rounded-2xl bg-white/95 text-gray-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-white/50 appearance-none"
                    >
                      <option value="" disabled>{role === 'CLIENT' ? 'Quale servizio ti serve di più?' : 'Quale servizio offri?'}</option>
                      {SERVICES.map((x) => <option key={x} value={x}>{x}</option>)}
                    </select>
                    <input
                      type="text"
                      value={zone}
                      onChange={(e) => setZone(e.target.value)}
                      placeholder="Quartiere o città (facoltativo)"
                      aria-label="Quartiere o città"
                      className="w-full px-4 py-3.5 rounded-2xl bg-white/95 text-gray-900 placeholder-gray-400 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-white/50"
                    />
                    <label className="flex items-start gap-3 text-xs text-white text-left leading-relaxed py-1">
                      <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required className="mt-0.5 w-5 h-5 flex-shrink-0 accent-gray-900" />
                      <span>Voglio essere avvisato del lancio via email. Ho letto l&apos;<Link href="/privacy" className="underline font-semibold">informativa privacy</Link>.</span>
                    </label>
                    {error && <p role="alert" className="text-sm font-semibold text-gray-900 bg-white rounded-2xl px-4 py-3">{error}</p>}

                    <button
                      type="submit"
                      disabled={submitting || !email || !name || !service || !consent}
                      className="w-full bg-gray-900 text-white font-bold py-3.5 rounded-2xl shadow-lg active:scale-[0.97] transition-all text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {submitting ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <Sparkles size={16} />
                          Avvisami al lancio
                        </>
                      )}
                    </button>
                  </form>
                </motion.div>
              ) : (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                  className="text-center py-6"
                >
                  <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 size={32} className="text-white" />
                  </div>
                  <h3 className="text-xl font-extrabold text-white">Sei dentro! 🎉</h3>
                  <p className="text-sm text-white/80 mt-2 max-w-xs mx-auto">
                    Sei in lista. Ti scriviamo appena Service to U è live.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section className="px-5 mt-10 mb-8">
        <div className="max-w-lg mx-auto">
          <h2 className="text-xl font-bold text-gray-900 text-center mb-6">Domande frequenti</h2>

          <div className="space-y-2">
            {FAQS.map((faq, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="bg-white rounded-2xl border border-gray-100 overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between p-4 text-left"
                >
                  <span className="text-sm font-semibold text-gray-900 pr-4">{faq.q}</span>
                  {openFaq === i ? (
                    <ChevronUp size={16} className="text-gray-400 flex-shrink-0" />
                  ) : (
                    <ChevronDown size={16} className="text-gray-400 flex-shrink-0" />
                  )}
                </button>
                <AnimatePresence>
                  {openFaq === i && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="text-sm text-gray-500 px-4 pb-4 leading-relaxed">{faq.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="bg-gray-900 px-5 py-10 rounded-t-3xl mt-4">
        <div className="max-w-lg mx-auto text-center">
          <h3 className="text-lg font-extrabold text-white">Service to U</h3>
          <p className="text-sm text-gray-400 mt-1">Fai swipe, arriva chi risolve.</p>

          <div className="flex justify-center gap-4 mt-6">
            <button
              onClick={scrollToForm}
              className="bg-primary-500 text-white font-semibold px-5 py-2.5 rounded-2xl text-sm active:scale-[0.97] transition-transform"
            >
              Avvisami
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-800">
            <p className="text-xs text-gray-500">
              © Service to U, progetto in fase di sviluppo · <Link href="/privacy" className="underline">Privacy</Link>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
