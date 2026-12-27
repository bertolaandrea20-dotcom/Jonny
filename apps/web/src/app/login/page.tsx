'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ErrorBox } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      router.replace('/');
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen">
      <div className="gradient-hero pt-16 pb-20 rounded-b-[3rem] text-center text-white">
        <h1 className="text-4xl font-extrabold tracking-tight">Service to U</h1>
        <p className="text-white/90 mt-1 font-medium">Ci pensa U.</p>
      </div>
      <form onSubmit={submit} className="card-elevated max-w-sm mx-5 sm:mx-auto -mt-10 p-6 space-y-4 relative">
        <h2 className="text-xl font-bold">Entra</h2>
        <label className="block text-sm font-medium text-gray-700">Email
          <input className="input-field mt-1.5" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-sm font-medium text-gray-700">Password
          <input className="input-field mt-1.5" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <ErrorBox>{error}</ErrorBox>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Un attimo…' : 'Entra'}</button>
      </form>
      <p className="text-center text-sm text-gray-600 mt-6">Non hai un account? <Link href="/register" className="text-primary-600 font-semibold">Registrati</Link></p>
    </div>
  );
}
