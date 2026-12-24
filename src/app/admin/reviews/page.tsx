'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { useAdmin } from '@/hooks/use-admin';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ArrowRight, Check, Loader2, Star, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';

type Review = {
  id: string;
  userName?: string;
  userPhoto?: string;
  rating?: number;
  comment?: string;
  status?: string;
  createdAt?: { seconds?: number };
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'قيد الموافقة',
  approved: 'منشور',
  rejected: 'مرفوض',
};

export default function AdminReviewsPage() {
  const firestore = useFirestore();
  const { isAdmin, isLoading } = useAdmin();
  const router = useRouter();
  const { toast } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => { if (!isLoading && !isAdmin) router.push('/'); }, [isAdmin, isLoading, router]);
  useEffect(() => {
    if (!firestore || !isAdmin) return;
    return onSnapshot(collection(firestore, 'reviews'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) }));
      list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setReviews(list);
      setLoading(false);
    }, () => setLoading(false));
  }, [firestore, isAdmin]);

  const statusOf = (r: Review) => r.status || 'approved';
  const counts = useMemo(() => ({
    pending: reviews.filter((r) => statusOf(r) === 'pending').length,
    approved: reviews.filter((r) => statusOf(r) === 'approved').length,
    rejected: reviews.filter((r) => statusOf(r) === 'rejected').length,
    all: reviews.length,
  }), [reviews]);
  const shown = filter === 'all' ? reviews : reviews.filter((r) => statusOf(r) === filter);

  const act = async (review: Review, status: 'approved' | 'rejected') => {
    if (!firestore || busyId) return;
    setBusyId(review.id);
    try {
      await updateDoc(doc(firestore, 'reviews', review.id), { status, reviewedAt: serverTimestamp() });
      toast({ title: status === 'approved' ? 'تم نشر التقييم' : 'تم رفض التقييم' });
    } catch {
      toast({ variant: 'destructive', title: 'معرفناش ننفذ', description: 'حاول تاني.' });
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (review: Review) => {
    if (!firestore || busyId) return;
    setBusyId(review.id);
    try {
      await deleteDoc(doc(firestore, 'reviews', review.id));
      toast({ title: 'تم حذف التقييم' });
    } catch {
      toast({ variant: 'destructive', title: 'معرفناش نحذف', description: 'حاول تاني.' });
    } finally {
      setBusyId(null);
    }
  };

  if (isLoading || loading) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin" /></div>;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-20">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" className="rounded-xl" onClick={() => router.push('/admin')}><ArrowRight className="h-4 w-4" /></Button>
        <h1 className="text-2xl font-black">تقييمات المستخدمين</h1>
        <Badge className="rounded-full bg-amber-500 font-black text-white">{counts.pending} قيد الموافقة</Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {([
          ['pending', `قيد الموافقة (${counts.pending})`],
          ['approved', `منشورة (${counts.approved})`],
          ['rejected', `مرفوضة (${counts.rejected})`],
          ['all', `الكل (${counts.all})`],
        ] as const).map(([value, label]) => (
          <Button
            key={value}
            variant={filter === value ? 'default' : 'outline'}
            className="rounded-xl font-black"
            onClick={() => setFilter(value)}
          >
            {label}
          </Button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Card className="rounded-3xl border-0 bg-white p-10 text-center font-bold text-muted-foreground shadow-sm">
          مفيش تقييمات في القسم ده.
        </Card>
      ) : shown.map((review) => (
        <Card key={review.id} className="rounded-3xl border-0 bg-white shadow-sm">
          <CardContent className="flex flex-wrap items-start gap-4 p-5">
            <Avatar className="h-12 w-12">
              <AvatarImage src={review.userPhoto || ''} alt={review.userName || ''} />
              <AvatarFallback className="font-black">{(review.userName || 'م').slice(0, 1)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-black">{review.userName || 'مستخدم الحضور'}</h4>
                <Badge variant="outline" className="rounded-full font-black">{STATUS_LABEL[statusOf(review)]}</Badge>
              </div>
              <div className="mt-1 flex items-center gap-0.5" aria-label={`تقييم ${review.rating || 0} من 5`}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className={s <= (review.rating || 0) ? 'h-4 w-4 fill-amber-400 text-amber-400' : 'h-4 w-4 text-muted-foreground/40'} />
                ))}
              </div>
              <p className="mt-2 whitespace-pre-wrap font-semibold leading-relaxed text-muted-foreground">{review.comment}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {statusOf(review) !== 'approved' && (
                <Button className="gap-1 rounded-xl bg-emerald-600 font-black hover:bg-emerald-700" disabled={busyId === review.id} onClick={() => void act(review, 'approved')}>
                  <Check className="h-4 w-4" /> موافقة ونشر
                </Button>
              )}
              {statusOf(review) !== 'rejected' && (
                <Button variant="outline" className="gap-1 rounded-xl font-black text-rose-600" disabled={busyId === review.id} onClick={() => void act(review, 'rejected')}>
                  <X className="h-4 w-4" /> رفض
                </Button>
              )}
              <Button variant="ghost" size="icon" className="rounded-xl text-destructive" disabled={busyId === review.id} onClick={() => void remove(review)} title="حذف">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
