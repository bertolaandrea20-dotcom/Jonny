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
    if (!(v >= 5 && v <= 200)) { setMsg(''); return setError('Il prezzo deve essere tra 5 e 200 € l’ora'); }
    run(() => api.addService(id, v).then(() => setActive((a) => ({ ...a, [id]: v }))), 'Prezzo salvato');
  };
  const removeService = (id: string) => run(() => api.removeService(id).then(() => setActive((a) => { const { [id]: _, ...rest } = a; return rest; })), 'Servizio tolto');
  const setDay = (d: number, patch: Partial<Slot> | null) => setSlots((all) => {
    const rest = all.filter((s) => s.dayOfWeek !== d);
    if (!patch) return rest;
    return [...rest, { dayOfWeek: d, startTime: '09:00', endTime: '18:00', ...all.find((s) => s.dayOfWeek === d), ...patch }];
  });

  if (!ready) return <ErrorBox>{error}</ErrorBox>;
  return (
    <>
      <section className="card-elevated p-5 grid grid-cols-2 gap-3 text-center">
        <div><b className="block text-2xl font-extrabold text-emerald-700">{euro(earned.totalEarned)}</b><span className="text-xs text-gray-600">sbloccati per te</span></div>
        <div><b className="block text-2xl font-extrabold text-primary-600">{euro(earned.pendingEarnings)}</b><span className="text-xs text-gray-600">ancora bloccati</span></div>
        <p className="col-span-2 text-xs text-gray-500">Importi simulati, al netto della commissione del {earned.platformFeeRate}.</p>
      </section>
      <div className="sticky top-2 z-10 empty:hidden">{msg && <p role="status" className="bg-emerald-600 text-white font-semibold text-sm rounded-2xl px-4 py-3 shadow-lg">{msg}</p>}<ErrorBox>{error}</ErrorBox></div>
      <section className="card-elevated p-5">
        <h2 className="font-bold text-lg">Servizi e prezzi</h2>
        {CATEGORIES.map((c) => (
          <div key={c.key} className="mt-4"><h3 className="text-sm font-bold text-gray-600">{c.icon} {c.label}</h3>
            {catalog.filter((s) => s.category === c.key).map((s) => (
              <div key={s.id} className="flex items-center gap-2 py-2">
                <span className={clsx('flex-1 text-sm', s.id in active && 'font-bold')}>{s.name}</span>
                <input aria-label={`Prezzo orario ${s.name}`} inputMode="decimal" placeholder="€/ora" className="input-field !w-20 !px-3 !py-2 text-center" value={prices[s.id] ?? ''} onChange={(e) => setPrices({ ...prices, [s.id]: e.target.value })} />
                {s.id in active && String(active[s.id]) === prices[s.id]
                  ? <button onClick={() => removeService(s.id)} className="w-20 text-sm text-gray-500 underline py-2">Togli</button>
                  : <button onClick={() => saveService(s.id)} className="w-20 rounded-xl bg-gray-900 text-white text-sm font-bold py-2.5">{s.id in active ? 'Salva' : 'Offri'}</button>}
              </div>
            ))}
          </div>
        ))}
      </section>
      <section className="card-elevated p-5">
        <h2 className="font-bold text-lg mb-2">I tuoi orari</h2>
        {WEEK.map((d) => {
          const s = slots.find((x) => x.dayOfWeek === d);
          return (
            <div key={d} className="flex items-center gap-2 h-14">
              <label className="flex items-center gap-3 w-24 font-semibold"><input type="checkbox" className="w-5 h-5 accent-primary-500" checked={!!s} onChange={(e) => setDay(d, e.target.checked ? {} : null)} />{DAYS[d]}</label>
              {s ? <>{(['startTime', 'endTime'] as const).map((k) => <select key={k} aria-label={`${DAYS[d]} ${k === 'startTime' ? 'inizio' : 'fine'}`} className="input-field !py-2 !px-3" value={s[k]} onChange={(e) => setDay(d, { [k]: e.target.value })}>{HOURS.map((h) => <option key={h}>{h}</option>)}</select>)}</> : <span className="text-sm text-gray-500">non disponibile</span>}
            </div>
          );
        })}
        <button className="btn-primary w-full mt-3" onClick={() => run(() => api.setAvailability(slots), 'Orari salvati')}>Salva orari</button>
      </section>
      <section className="card-elevated p-5">
        <label className="font-bold text-lg">Presentati<textarea className="input-field mt-2 text-base font-normal" rows={3} maxLength={600} placeholder="Chi sei, che esperienza hai, come lavori" value={bio} onChange={(e) => setBio(e.target.value)} /></label>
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
      <div className="page-container -mt-3 space-y-4">
        {user.role === 'PROFESSIONAL' && <Work />}
        <form onSubmit={save} className="card-elevated p-5 space-y-4">
          <h2 className="font-bold text-lg">I tuoi dati</h2>
          <label className="block text-sm font-medium text-gray-700">Telefono<input className="input-field mt-1.5" type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
          <label className="block text-sm font-medium text-gray-700">Zona<select className="input-field mt-1.5" required value={zone} onChange={(e) => setZone(e.target.value)}><option value="" disabled>Scegli la zona</option>{ZONES.map(([z]) => <option key={z}>{z}</option>)}</select></label>
          {msg && <p role="status" className="text-emerald-700 text-sm font-semibold">{msg}</p>}
          <ErrorBox>{error}</ErrorBox>
          <button className="btn-secondary w-full">Salva</button>
        </form>
        <div className="flex justify-between text-sm px-2"><Link href="/privacy" className="text-gray-500 underline py-2">Privacy</Link><button className="font-semibold text-red-600 py-2" onClick={() => { logout(); router.replace('/login'); }}>Esci</button></div>
      </div>
    </>
  );
}
