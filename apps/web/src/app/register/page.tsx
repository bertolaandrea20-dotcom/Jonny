'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clsx } from 'clsx';
import { ErrorBox } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { zoneData, ZONES } from '@/lib/zones';

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const [role, setRole] = useState<'CLIENT' | 'PROFESSIONAL'>('CLIENT');
  const [f, setF] = useState({ firstName: '', lastName: '', email: '', password: '', zone: '' });
  const [ok, setOk] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { zone, ...data } = f;
    try {
      await register({ ...data, role, ...zoneData(zone)! });
      router.replace(role === 'PROFESSIONAL' ? '/profile' : '/');
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen pb-10">
      <div className="gradient-hero pt-12 pb-20 rounded-b-[3rem] text-center text-white">
        <h1 className="text-3xl font-extrabold tracking-tight">Crea il tuo account</h1>
      </div>
      <form onSubmit={submit} className="card-elevated max-w-sm mx-5 sm:mx-auto -mt-12 p-6 space-y-4 relative">
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo di account">
          {([['CLIENT', '🙋', 'Cerco un servizio'], ['PROFESSIONAL', '🧰', 'Offro un servizio']] as const).map(([k, icon, label]) => (
            <button type="button" key={k} aria-pressed={role === k} onClick={() => setRole(k)}
              className={clsx('rounded-2xl border-2 py-4 text-sm font-semibold', role === k ? 'border-primary-500 bg-primary-50 text-primary-700' : 'border-gray-100 text-gray-600')}>
              <span className="block text-2xl mb-1">{icon}</span>{label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-medium text-gray-700">Nome<input className="input-field mt-1.5" autoComplete="given-name" required minLength={2} value={f.firstName} onChange={set('firstName')} /></label>
          <label className="text-sm font-medium text-gray-700">Cognome<input className="input-field mt-1.5" autoComplete="family-name" required minLength={2} value={f.lastName} onChange={set('lastName')} /></label>
        </div>
        <label className="block text-sm font-medium text-gray-700">Email<input className="input-field mt-1.5" type="email" autoComplete="email" required value={f.email} onChange={set('email')} /></label>
        <label className="block text-sm font-medium text-gray-700">Password<input className="input-field mt-1.5" type="password" autoComplete="new-password" required minLength={8} placeholder="Almeno 8 caratteri" value={f.password} onChange={set('password')} /></label>
        <label className="block text-sm font-medium text-gray-700">Zona di Milano
          <select className="input-field mt-1.5" required value={f.zone} onChange={set('zone')}>
            <option value="" disabled>Scegli la zona</option>
            {ZONES.map(([z]) => <option key={z}>{z}</option>)}
          </select>
        </label>
        <label className="flex gap-3 text-xs text-gray-600 leading-relaxed">
          <input type="checkbox" required checked={ok} onChange={(e) => setOk(e.target.checked)} className="w-5 h-5 accent-primary-500 flex-shrink-0" />
          <span>Ho almeno 18 anni e ho letto l&apos;<Link href="/privacy" className="underline font-semibold">informativa privacy</Link>.</span>
        </label>
        <ErrorBox>{error}</ErrorBox>
        <button className="btn-primary w-full" disabled={busy || !ok}>{busy ? 'Un attimo…' : 'Crea account'}</button>
      </form>
      <p className="text-center text-sm text-gray-600 mt-6">Hai già un account? <Link href="/login" className="text-primary-600 font-semibold">Entra</Link></p>
    </div>
  );
}
