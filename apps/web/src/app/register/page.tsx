'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ErrorBox } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { safeNext, store, zoneData, ZONES } from '@/lib/zones';

function Register() {
  const router = useRouter();
  const q = useSearchParams();
  const next = safeNext(q.get('next'));
  const booking = next?.startsWith('/professional');
  const { register } = useAuth();
  const [role, setRole] = useState<'CLIENT' | 'PROFESSIONAL'>(q.get('r') === 'pro' ? 'PROFESSIONAL' : 'CLIENT');
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', password: '', zone: '' });
  const [ok, setOk] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => { const zone = store.get('zone'); if (zone && zoneData(zone)) setF((x) => ({ ...x, zone })); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { zone, ...data } = f;
    try {
      await register({ ...data, role, ...zoneData(zone)! });
      router.replace(role === 'PROFESSIONAL' ? '/profile' : next ?? '/');
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="page pt-8">
      <Link href="/" className="font-extrabold text-xl tracking-tight">Service to U</Link>
      <h1 className="text-[clamp(2.25rem,11vw,3rem)] font-extrabold leading-none mt-8">{booking ? 'Ultimo passo: chi sei?' : 'Crea il tuo account'}</h1>
      {booking && <p className="text-lg mt-2">La tua scelta è salvata. Poi confermi e hai finito.</p>}
      <form onSubmit={submit} className="panel space-y-5 mt-6">
        {!booking && (
          <div className="grid grid-cols-2 gap-1 bg-ground rounded-2xl p-1" role="group" aria-label="Tipo di account">
            {([['CLIENT', 'Cerco aiuto'], ['PROFESSIONAL', 'Offro un servizio']] as const).map(([k, label]) => (
              <button type="button" key={k} aria-pressed={role === k} onClick={() => setRole(k)} className="chip !px-1">{label}</button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="font-bold">Nome<input className="input-field mt-2 font-normal" autoComplete="given-name" required minLength={2} value={f.firstName} onChange={set('firstName')} /></label>
          <label className="font-bold">Cognome<input className="input-field mt-2 font-normal" autoComplete="family-name" required minLength={2} value={f.lastName} onChange={set('lastName')} /></label>
        </div>
        <label className="block font-bold">Email<input className="input-field mt-2 font-normal" type="email" autoComplete="email" required value={f.email} onChange={set('email')} /></label>
        <label className="block font-bold">Password <span className="font-normal text-soft">Almeno 8 caratteri</span><input className="input-field mt-2 font-normal" type="password" autoComplete="new-password" required minLength={8} value={f.password} onChange={set('password')} /></label>
        <label className="block font-bold">Zona di Milano
          <select className="input-field mt-2 font-normal" required value={f.zone} onChange={set('zone')}>
            <option value="" disabled>Scegli la zona</option>
            {ZONES.map(([z]) => <option key={z}>{z}</option>)}
          </select>
        </label>
        <label className="flex gap-3 items-start">
          <input type="checkbox" required checked={ok} onChange={(e) => setOk(e.target.checked)} className="w-6 h-6 accent-ink flex-shrink-0" />
          <span>Ho almeno 18 anni e ho letto l’<Link href="/privacy" className="link">informativa privacy</Link>.</span>
        </label>
        <ErrorBox>{error}</ErrorBox>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Un attimo…' : booking ? 'Crea account e torna alla prenotazione' : 'Crea account'}</button>
      </form>
      <p className="text-center mt-6">Hai già un account? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="link">Entra</Link></p>
    </div>
  );
}

export default function RegisterPage() {
  return <Suspense><Register /></Suspense>;
}
