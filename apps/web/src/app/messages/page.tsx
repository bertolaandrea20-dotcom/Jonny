'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Avatar } from '@/components/avatar';
import { Empty, ErrorBox, Header, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireUser } from '@/lib/auth-context';
import { when } from '@/lib/zones';

export default function MessagesPage() {
  const { user } = useRequireUser();
  const [list, setList] = useState<any[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    const load = () => api.getConversations().then(setList).catch((e) => setError(e.message));
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [user]);

  if (!user || (!list && !error)) return <Waiting />;
  return (
    <>
      <Header title="Messaggi" />
      <div className="page-container -mt-3 space-y-2">
        <ErrorBox>{error}</ErrorBox>
        {list?.length === 0 && <Empty icon="💬" title="Nessun messaggio" text="Le conversazioni con clienti e professionisti compaiono qui." />}
        {list?.map((c) => (
          <Link key={c.partnerId} href={`/messages/chat?u=${c.partnerId}&n=${encodeURIComponent(c.partnerName.split(' ')[0])}`} className="card-elevated p-4 flex gap-3 items-center">
            <Avatar src={c.partnerAvatar} name={c.partnerName} />
            <span className="flex-1 min-w-0"><b className="block">{c.partnerName.split(' ')[0]}</b><span className="block text-sm text-gray-500 truncate">{c.lastMessage}</span></span>
            <span className="text-right"><span className="block text-xs text-gray-500">{when(c.timestamp)}</span>{c.unreadCount > 0 && <span className="inline-block mt-1 bg-primary-500 text-white text-xs font-bold rounded-full px-2 py-0.5">{c.unreadCount}</span>}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
