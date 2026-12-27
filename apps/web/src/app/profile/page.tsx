'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clsx } from 'clsx';
import { ErrorBox, Header, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth-context';
import { CATEGORIES, DAYS, euro, zoneData, ZONES } from '@/lib/zones';

const WEEK = [1, 2, 3, 4, 5, 6, 0];
const HOURS = Array.from({ length: 33 }, (_, i) => `${String(7 + (i >> 1)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
type Slot = { dayOfWeek: number; startTime: string; endTime: string };

function Work() {
  const [catalog, setCatalog] = useState<any[]>([]);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [active, setActive] = useState<Record<string, number>>({});
  const [bio, setBio] = useState('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [earned, setEarned] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([api.getServices(), api.getMyProfessionalProfile(), api.getEarnings()]).then(([s, p, e]) => {
      setCatalog(s);
      setBio(p.bio ?? '');
      setSlots(p.availability.map(({ dayOfWeek, startTime, endTime }: Slot) => ({ dayOfWeek, startTime, endTime })));
      const on = Object.fromEntries(p.services.map((x: any) => [x.serviceId, x.customRate ?? p.hourlyRate ?? 0]));
      setActive(on);
      setPrices(Object.fromEntries(Object.entries(on).map(([k, v]) => [k, String(v)])));
      setEarned(e);
      setReady(true);
    }).catch((e) => setError(e.message));
  }, []);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setError(''); setMsg('');
    try { await fn(); setMsg(done); } catch (e: any) { setError(e.message); }
  };
  const saveService = (id: string) => {
    const v = Number((prices[id] ?? '').replace(',', '.'));
    if (!(v >= 5 && v <= 200)) { setMsg(''); return setError('Scrivi un prezzo tra 5 e 200 € l’ora'); }
    run(() => api.addService(id, v).then(() => setActive((a) => ({ ...a, [id]: v }))), 'Prezzo salvato: ora i clienti lo vedono');
  };
  const removeService = (id: string) => run(() => api.removeService(id).then(() => setActive((a) => { const { [id]: _, ...rest } = a; return rest; })), 'Servizio tolto: i clienti non lo vedono più');
  const setDay = (d: number, patch: Partial<Slot> | null) => setSlots((all) => {
    const rest = all.filter((s) => s.dayOfWeek !== d);
    if (!patch) return rest;
    return [...rest, { dayOfWeek: d, startTime: '09:00', endTime: '18:00', ...all.find((s) => s.dayOfWeek === d), ...patch }];
  });

  if (!ready) return <ErrorBox>{error}</ErrorBox>;
  return (
    <>
      <section className="grid grid-cols-2 gap-3">
        <div className="bg-yes text-white rounded-3xl p-5"><b className="block text-4xl font-extrabold tracking-tight">{euro(earned.totalEarned)}</b>sbloccati per te</div>
        <div className="bg-primary-500 rounded-3xl p-5"><b className="block text-4xl font-extrabold tracking-tight">{euro(earned.pendingEarnings)}</b>ancora bloccati</div>
        <p className="col-span-2 text-soft px-1">Versione di prova: importi simulati, già tolta la commissione del {earned.platformFeeRate}.</p>
      </section>
      <div className="sticky top-2 z-10 empty:hidden">{msg && <p role="status" className="bg-yes text-white font-bold rounded-2xl px-4 py-3">{msg}</p>}<ErrorBox>{error}</ErrorBox></div>
      <section className="panel">
        <h2 className="text-2xl font-extrabold">Servizi e prezzi</h2>
        <p className="text-soft mt-1">Il prezzo orario lo decidi tu. Attiva solo quello che vuoi fare.</p>
        {CATEGORIES.map((c) => (
          <div key={c.key} className="mt-4"><h3 className="text-lg font-extrabold">{c.label}</h3>
            {catalog.filter((s) => s.category === c.key).map((s) => (
              <div key={s.id} className="flex items-center gap-2 py-2">
                <span className={clsx('flex-1 text-base', s.id in active && 'font-bold')}>{s.name}</span>
                <input aria-label={`Prezzo orario ${s.name}`} inputMode="decimal" placeholder="€/ora" className="input-field !w-16 min-[380px]:!w-20 flex-shrink-0 !px-1 !py-2 text-center" value={prices[s.id] ?? ''} onChange={(e) => setPrices({ ...prices, [s.id]: e.target.value })} />
                {s.id in active && String(active[s.id]) === prices[s.id]
                  ? <button onClick={() => removeService(s.id)} className="w-16 min-[380px]:w-20 flex-shrink-0 h-12 link">Togli</button>
                  : <button onClick={() => saveService(s.id)} className="w-16 min-[380px]:w-20 flex-shrink-0 h-12 rounded-2xl bg-ink text-white font-bold">{s.id in active ? 'Salva' : 'Offri'}</button>}
              </div>
            ))}
          </div>
        ))}
      </section>
      <section className="panel">
        <h2 className="text-2xl font-extrabold">Quando lavori</h2>
        <div className="flex flex-wrap gap-2 my-4">
          {([['Lun–Ven, 9–18', [1, 2, 3, 4, 5], '09:00', '18:00'], ['Sere, 18–22', [1, 2, 3, 4, 5], '18:00', '22:00'], ['Weekend, 9–18', [6, 0], '09:00', '18:00']] as [string, number[], string, string][]).map(([label, d, startTime, endTime]) => <button key={label} className="chip" onClick={() => setSlots(d.map((dayOfWeek) => ({ dayOfWeek, startTime, endTime })))}>{label}</button>)}
        </div>
        {WEEK.map((d) => {
          const s = slots.find((x) => x.dayOfWeek === d);
          return (
            <div key={d} className="flex items-center gap-2 h-14">
              <label className="flex items-center gap-2 w-[70px] min-[380px]:w-[88px] flex-shrink-0 font-semibold"><input type="checkbox" className="w-6 h-6 accent-ink" checked={!!s} onChange={(e) => setDay(d, e.target.checked ? {} : null)} />{DAYS[d]}</label>
              {s ? <>{(['startTime', 'endTime'] as const).map((k) => <select key={k} aria-label={`${DAYS[d]} ${k === 'startTime' ? 'inizio' : 'fine'}`} className="input-field !min-h-[48px] !py-2 !pl-2.5 !pr-0 min-[380px]:!px-3" value={s[k]} onChange={(e) => setDay(d, { [k]: e.target.value })}>{HOURS.map((h) => <option key={h}>{h}</option>)}</select>)}</> : <span className="text-soft">libero</span>}
            </div>
          );
        })}
        <button className="btn-primary w-full mt-3" onClick={() => run(() => api.setAvailability(slots), 'Orari salvati')}>Salva orari</button>
      </section>
      <section className="panel">
        <label className="text-2xl font-extrabold tracking-tight">Presentati<textarea className="input-field mt-3 font-normal tracking-normal" rows={3} maxLength={600} placeholder="Per esempio: 8 anni di esperienza, porto io i prodotti, amo i gatti" value={bio} onChange={(e) => setBio(e.target.value)} /></label>
        <button className="btn-primary w-full mt-3" onClick={() => run(() => api.updateProfessionalProfile({ bio }), 'Presentazione salvata')}>Salva presentazione</button>
      </section>
    </>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, logout, refreshUser } = useRequireUser();
  const [phone, setPhone] = useState('');
  const [zone, setZone] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { setPhone(user?.phone ?? ''); setZone(user?.address ?? ''); }, [user]);
  if (!user) return <Waiting />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(''); setError('');
    try { await api.updateProfile({ phone, ...(zoneData(zone) ?? {}) }); await refreshUser(); setMsg('Dati salvati'); } catch (err: any) { setError(err.message); }
  };

  return (
    <>
      <Header title={`${user.firstName} ${user.lastName}`} sub={user.email} />
      <div className="page space-y-3">
        {user.role === 'PROFESSIONAL' && <Work />}
        <form onSubmit={save} className="panel space-y-4">
          <h2 className="text-2xl font-extrabold">I tuoi dati</h2>
          <label className="block font-bold">Telefono<input className="input-field mt-2 font-normal" type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
          <label className="block font-bold">Zona<select className="input-field mt-2 font-normal" required value={zone} onChange={(e) => setZone(e.target.value)}><option value="" disabled>Scegli la zona</option>{ZONES.map(([z]) => <option key={z}>{z}</option>)}</select></label>
          {msg && <p role="status" className="text-yes font-bold">{msg}</p>}
          <ErrorBox>{error}</ErrorBox>
          <button className="btn-secondary w-full">Salva</button>
        </form>
        <div className="flex justify-between px-1"><Link href="/privacy" className="link py-3">Privacy</Link><button className="link py-3" onClick={() => { logout(); router.replace('/login'); }}>Esci dall’account</button></div>
      </div>
    </>
  );
}
