'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { collection, onSnapshot } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { useAdmin } from '@/hooks/use-admin';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Loader2, Mail } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function AdminMessagesPage() {
  const firestore = useFirestore();
  const { isAdmin, isLoading } = useAdmin();
  const router = useRouter();
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { if (!isLoading && !isAdmin) router.push('/'); }, [isAdmin, isLoading, router]);
  useEffect(() => {
    if (!firestore || !isAdmin) return;
    return onSnapshot(collection(firestore, 'contactMessages'), (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      list.sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setMessages(list); setLoading(false);
    }, () => setLoading(false));
  }, [firestore, isAdmin]);
  if (isLoading || loading) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin" /></div>;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-20">
      <div className="flex items-center gap-3">
        <Button variant="outline" className="rounded-xl" onClick={() => router.push('/admin')}><ArrowRight className="h-4 w-4" /></Button>
        <h1 className="text-2xl font-black">رسائل التواصل ({messages.length})</h1>
      </div>
      {messages.length === 0 ? (
        <Card className="rounded-3xl border-0 bg-white p-10 text-center font-bold text-muted-foreground shadow-sm">مفيش رسائل تواصل لسه.</Card>
      ) : messages.map((m) => (
        <Card key={m.id} className="rounded-3xl border-0 bg-white shadow-sm">
          <CardContent className="flex flex-wrap items-center gap-4 p-5">
            <div className="rounded-2xl bg-primary/10 p-3 text-primary"><Mail className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <h4 className="truncate font-black">{m.name || m.displayName || 'زائر'}</h4>
              <p className="truncate text-sm font-semibold text-muted-foreground">{m.subject || m.message || ''}</p>
              <p className="text-xs font-bold text-muted-foreground" dir="ltr">{m.email || ''}</p>
            </div>
            <Badge className="rounded-full font-black">{m.status || 'pending'}</Badge>
            <Button asChild className="rounded-xl font-black"><Link href={`/admin/messages/${m.id}`}>فتح</Link></Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
