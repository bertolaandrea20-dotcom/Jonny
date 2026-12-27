'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowUp } from 'lucide-react';
import { clsx } from 'clsx';
import { Avatar } from '@/components/avatar';
import { ErrorBox, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth-context';

const STARTERS = [
  ['Ciao! Hai esperienza con lavori come questo?', 'Ciao! Porti tu il materiale?', 'Ciao! Ti spiego meglio cosa mi serve.'],
  ['Ciao! Ho ricevuto la richiesta, a presto.', 'Ciao! C’è qualcosa che devo sapere prima di venire?'],
];

function Chat() {
  const router = useRouter();
  const q = useSearchParams();
  const partner = q.get('u') ?? '';
  const name = q.get('n') ?? 'Conversazione';
  const { user } = useRequireUser();
  const [list, setList] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const m = await api.getMessages(partner);
      setList(m);
      setError('');
      if (m.some((x) => !x.sent)) api.markAsRead(partner).catch(() => {});
    } catch (e: any) { setError(e.message); }
  }, [partner]);

  useEffect(() => {
    if (!user || !partner) return;
    load();
    const t = setInterval(load, 4_000);
    return () => clearInterval(t);
  }, [user, partner, load]);

  useEffect(() => { end.current?.scrollIntoView(); }, [list.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    setBusy(true);
    try {
      await api.sendMessage(partner, content);
      setText('');
      await load();
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  };

  if (!user) return <Waiting />;
  return (
    <div className="flex flex-col h-[100dvh] max-w-lg mx-auto">
      <header className="flex items-center gap-3 px-4 py-3 bg-white"><button onClick={() => router.back()} aria-label="Indietro" className="w-11 h-11 -ml-2 grid place-items-center"><ArrowLeft /></button><Avatar name={name} size="sm" /><h1 className="text-xl font-extrabold">{name}</h1></header>
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
        {!list.length && !error && <div className="pt-6"><p className="text-2xl font-extrabold tracking-tight">Rompi il ghiaccio</p><div className="grid gap-2 mt-4 justify-items-start">{STARTERS[user.role === 'PROFESSIONAL' ? 1 : 0].map((t) => <button key={t} onClick={() => setText(t)} className="bg-white rounded-2xl px-4 py-3 text-left font-semibold">{t}</button>)}</div></div>}
        {list.map((m) => <p key={m.id} className={clsx('max-w-[80%] w-fit rounded-3xl px-4 py-2.5 break-words text-[17px] whitespace-pre-wrap', m.sent ? 'ml-auto bg-primary-500 rounded-br-lg' : 'bg-white rounded-bl-lg')}>{m.text}</p>)}
        <div ref={end} />
      </div>
      <div className="px-4"><ErrorBox>{error}</ErrorBox></div>
      <form onSubmit={send} className="flex gap-2 p-3 bg-white"><input className="input-field !rounded-full" aria-label="Messaggio" placeholder={`Scrivi a ${name}`} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /><button aria-label="Invia" disabled={busy || !text.trim()} className="w-[52px] h-[52px] rounded-full bg-ink text-white grid place-items-center flex-shrink-0 disabled:opacity-40"><ArrowUp /></button></form>
    </div>
  );
}

export default function ChatPage() {
  return <Suspense fallback={<Waiting />}><Chat /></Suspense>;
}
