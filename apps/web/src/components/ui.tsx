'use client';

import { ReactNode, useEffect, useRef } from 'react';
import { clsx } from 'clsx';
import { Check, Lock, LockOpen } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { euro } from '@/lib/zones';
import { PageLoading } from './loading-spinner';

export function Header({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="page !pb-6 pt-10">
      <h1 className="text-4xl font-extrabold leading-none">{title}</h1>
      {sub && <p className="text-soft mt-2">{sub}</p>}
    </header>
  );
}

export function ErrorBox({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="bg-primary-100 text-primary-900 font-semibold px-4 py-3 rounded-2xl">{children}</p> : null;
}

export function Empty({ img, title, text, action }: { img?: string; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="bg-white rounded-3xl overflow-hidden">
      {img && <img src={img} alt="" className="w-full h-48 object-cover" />}
      <div className="p-6">
        <h2 className="text-2xl font-extrabold">{title}</h2>
        <p className="text-soft mt-1">{text}</p>
        {action && <div className="mt-5">{action}</div>}
      </div>
    </div>
  );
}

/** Attesa, oppure avviso con "Riprova" se il server non risponde. */
export function Waiting() {
  const { offline, refreshUser } = useAuth();
  if (!offline) return <PageLoading />;
  return (
    <div className="page pt-16">
      <Empty title="Il server non risponde" text="Se era a riposo gli serve circa un minuto per ripartire. Non hai perso niente."
        action={<button className="btn-primary w-full" onClick={() => refreshUser()}>Riprova</button>} />
    </div>
  );
}

/** Conferma dal basso: il titolo dice cosa succede, i bottoni dicono cosa fanno. */
export function Sheet({ title, text, yes, no, onYes, onClose, busy }: { title: string; text: string; yes: string; no: string; onYes: () => void; onClose: () => void; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="sheet-title"
      className="sheet m-0 mt-auto w-full max-w-none sm:max-w-lg sm:mx-auto rounded-t-3xl p-6 pb-8 bg-white text-ink backdrop:bg-ink/60">
      <h2 id="sheet-title" className="text-2xl font-extrabold">{title}</h2>
      <p className="text-soft mt-2">{text}</p>
      <div className="grid gap-2 mt-6">
        <button className="btn-primary" disabled={busy} onClick={onYes}>{yes}</button>
        <button className="btn-secondary" onClick={onClose}>{no}</button>
      </div>
    </dialog>
  );
}

const STEPS = ['Richiesta', 'Accettata', 'Lavoro finito', 'Sbloccati'];

/** La cosa che ci distingue: dove sono i soldi, sempre in vista. */
export function MoneyTrack({ status, payment, pro }: { status: string; payment?: { status: string; amount: number } | null; pro: boolean }) {
  if (!payment) return null;
  const back = payment.status === 'REFUNDED';
  const free = payment.status === 'RELEASED';
  const at = free ? 4 : status === 'COMPLETED' || status === 'DISPUTED' ? 3 : status === 'PENDING' ? 1 : 2;
  const Icon = back || free ? LockOpen : Lock;
  const label = back ? (pro ? 'restituiti al cliente' : 'tornati a te') : free ? (pro ? 'sbloccati per te' : 'al professionista') : 'bloccati';
  return (
    <div className={clsx('rounded-2xl p-4', free ? 'bg-yes text-white' : back ? 'bg-ground' : 'bg-primary-500 text-ink')}>
      <p className="flex items-center gap-2 text-xl font-extrabold tracking-tight"><Icon size={22} strokeWidth={2.6} aria-hidden />{euro(payment.amount)} {label}</p>
      {!back && (
        <ol className="grid grid-cols-4 gap-1 mt-3">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === at - 1 ? 'step' : undefined}>
              <span className={clsx('block h-2 rounded-full', free ? 'bg-white' : i < at ? 'bg-ink' : 'bg-ink/20')} />
              <span className={clsx('hidden min-[380px]:flex items-center gap-0.5 text-[13px] leading-tight mt-1.5', i < at && 'font-bold')}>{s}{i < at && <Check size={13} strokeWidth={3} aria-hidden />}</span>
              {i === at - 1 && <span className="sr-only">, siamo qui</span>}
            </li>
          ))}
        </ol>
      )}
      {!back && <p aria-hidden className="min-[380px]:hidden text-sm font-bold mt-1.5">{STEPS[at - 1]}</p>}
    </div>
  );
}
