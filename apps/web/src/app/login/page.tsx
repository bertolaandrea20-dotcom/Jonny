'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ErrorBox } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { safeNext } from '@/lib/zones';

function Login() {
  const router = useRouter();
  const next = useSearchParams().get('next');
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
      router.replace(safeNext(next) ?? '/');
    } catch (err: any) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="page pt-8">
      <Link href="/" className="font-extrabold text-xl tracking-tight">Service to U</Link>
      <h1 className="text-5xl font-extrabold leading-none mt-10">Bentornato</h1>
      <form onSubmit={submit} className="panel space-y-5 mt-6">
        <label className="block font-bold">Email<input className="input-field mt-2 font-normal" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="block font-bold">Password<input className="input-field mt-2 font-normal" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <ErrorBox>{error}</ErrorBox>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Un attimo…' : 'Entra'}</button>
      </form>
      <p className="text-center mt-6">Prima volta qui? <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="link">Crea un account</Link></p>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense><Login /></Suspense>;
}
