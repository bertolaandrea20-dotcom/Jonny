'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowUp } from 'lucide-react';
import { clsx } from 'clsx';
import { Avatar } from '@/components/avatar';
import { ErrorBox, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth-context';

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
    <div className="flex flex-col h-[100dvh] max-w-lg mx-auto bg-white">
      <header className="flex items-center gap-3 px-4 py-3 border-b border-gray-100"><button onClick={() => router.back()} aria-label="Indietro" className="p-2 -ml-2"><ArrowLeft /></button><Avatar name={name} size="sm" /><h1 className="font-bold">{name}</h1></header>
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
        {!list.length && !error && <p className="text-center text-sm text-gray-500 pt-10">Scrivi il primo messaggio a {name}.</p>}
        {list.map((m) => <p key={m.id} className={clsx('max-w-[80%] w-fit rounded-3xl px-4 py-2.5 break-words whitespace-pre-wrap', m.sent ? 'ml-auto bg-primary-500 text-white rounded-br-lg' : 'bg-gray-100 rounded-bl-lg')}>{m.text}</p>)}
        <div ref={end} />
      </div>
      <div className="px-4"><ErrorBox>{error}</ErrorBox></div>
      <form onSubmit={send} className="flex gap-2 p-3 border-t border-gray-100"><input className="input-field !rounded-full !py-3" aria-label="Messaggio" placeholder="Messaggio" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} /><button aria-label="Invia" disabled={busy || !text.trim()} className="w-12 h-12 rounded-full bg-primary-500 text-white grid place-items-center flex-shrink-0 disabled:opacity-40"><ArrowUp /></button></form>
    </div>
  );
}

export default function ChatPage() {
  return <Suspense fallback={<Waiting />}><Chat /></Suspense>;
}
