'use client';

import { ReactNode } from 'react';
import { useAuth } from '@/lib/auth-context';
import { PageLoading } from './loading-spinner';

export function Header({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="gradient-hero-soft px-5 pt-10 pb-7">
      <div className="max-w-lg mx-auto flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">{title}</h1>
          {sub && <p className="text-sm text-gray-500 mt-1">{sub}</p>}
        </div>
        {right}
      </div>
    </div>
  );
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-2xl border border-red-100">{children}</p> : null;
}

export function Empty({ icon, title, text, action }: { icon: string; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="text-center py-14">
      <div className="text-5xl mb-4">{icon}</div>
      <p className="font-semibold text-gray-800">{title}</p>
      <p className="text-sm text-gray-500 mt-1 mb-6 max-w-xs mx-auto">{text}</p>
      {action}
    </div>
  );
}

/** Attesa, oppure avviso con "Riprova" se il server non risponde. */
export function Waiting() {
  const { offline, refreshUser } = useAuth();
  if (!offline) return <PageLoading />;
  return (
    <div className="page-container pt-24">
      <Empty icon="🔌" title="Il server non risponde" text="Se era fermo può servirgli un minuto per ripartire."
        action={<button className="btn-primary" onClick={() => refreshUser()}>Riprova</button>} />
    </div>
  );
}
