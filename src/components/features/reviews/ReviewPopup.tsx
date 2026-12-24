'use client';

import { useState, useEffect } from 'react';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc, collection, serverTimestamp, addDoc, deleteDoc, query, where, limit, getDocs } from 'firebase/firestore';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Star, SendHorizontal, BadgeCheck } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { notifyPlatformEvent } from '@/lib/telegram-events';

const RATING_LABELS = ['', 'ضعيف', 'مقبول', 'جيد', 'جيد جداً', 'ممتاز'];

/** نافذة تقييم احترافية: نجوم تفاعلية ووصف فوري وتحقق حقيقي من الإرسال. */
export default function ReviewPopup() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const permRef = useMemoFirebase(
    () => (user ? doc(firestore, 'reviewPermissions', user.uid) : null),
    [user, firestore],
  );
  const { data: permission } = useDoc<any>(permRef);

  const [isOpen, setIsOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (permission?.canReview) { setIsOpen(true); return; }
    if (!user || !firestore) return;
    // بطاقة التقييم تظهر للمستخدم المسجل لو لسه ما قيّمش،
    // ولو قفلها ترجع بعد أسبوع. تأخير بسيط عشان متزحمش أول فتح.
    let timer: ReturnType<typeof setTimeout> | null = null;
    let alive = true;
    (async () => {
      try {
        const dismissed = Number(localStorage.getItem(`alhodoor-review-dismissed-${user.uid}`) || 0);
        if (Date.now() - dismissed < 7 * 24 * 60 * 60 * 1000) return;
        const snap = await getDocs(query(collection(firestore, 'reviews'), where('userId', '==', user.uid), limit(1)));
        if (!alive || !snap.empty) return;
        timer = setTimeout(() => { if (alive) setIsOpen(true); }, 4000);
      } catch {}
    })();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, [permission, user, firestore]);

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open && user) {
      try { localStorage.setItem(`alhodoor-review-dismissed-${user.uid}`, String(Date.now())); } catch {}
    }
  };

  const shown = hover || rating;

  const handleSubmitReview = async () => {
    if (!user || !firestore || !comment.trim() || busy) return;
    setBusy(true);
    try {
      await addDoc(collection(firestore, 'reviews'), {
        userId: user.uid,
        userName: user.displayName || 'مستخدم الحضور',
        userPhoto: user.photoURL || '',
        rating,
        comment: comment.trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      await deleteDoc(doc(firestore, 'reviewPermissions', user.uid)).catch(() => {});
      notifyPlatformEvent('review_submitted', `التقييم: ${rating} من 5`);
      setIsOpen(false);
      setComment('');
      toast({
        title: 'تم استلام تقييمك',
        description: 'شكراً لك! تقييمك هيظهر في الصفحة الرئيسية بعد موافقة الإدارة.',
      });
    } catch {
      toast({
        title: 'معرفناش نبعت التقييم',
        description: 'اتأكد من الاتصال وحاول تاني.',
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="overflow-hidden rounded-[2rem] border-0 p-0 shadow-2xl sm:max-w-md" dir="rtl">
        <div className="sidebar-navy px-6 pb-6 pt-7 text-white">
          <DialogHeader className="text-right">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/20">
                <Star className="h-6 w-6 fill-amber-300 text-amber-300" />
              </span>
              <div>
                <DialogTitle className="text-xl font-black text-white">قيّم منصة الحضور</DialogTitle>
                <DialogDescription className="font-bold text-blue-100/85">
                  رأيك الحقيقي بيساعدنا نطوّر المنصة وبيظهر للمستخدمين.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="mt-6 flex items-center justify-center gap-1.5" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                aria-label={`تقييم ${s} من 5 — ${RATING_LABELS[s]}`}
                onClick={() => setRating(s)}
                onMouseEnter={() => setHover(s)}
                onFocus={() => setHover(s)}
                onBlur={() => setHover(0)}
                className="rounded-xl p-1 transition-transform hover:scale-110 active:scale-125"
              >
                <Star
                  className={
                    s <= shown
                      ? 'h-11 w-11 fill-amber-300 text-amber-300 drop-shadow'
                      : 'h-11 w-11 text-white/35'
                  }
                />
              </button>
            ))}
          </div>
          <p className="mt-2 text-center text-lg font-black text-amber-200">
            {shown} من 5 — {RATING_LABELS[shown]}
          </p>
        </div>

        <div className="space-y-4 px-6 pb-6 pt-5">
          <div>
            <Textarea
              placeholder="احكيلنا عن تجربتك مع المنصة: ايه أكتر حاجة عجبتك؟ وايه اللي محتاج تحسين؟"
              className="min-h-[120px] rounded-2xl text-right font-medium"
              value={comment}
              maxLength={2000}
              onChange={(e) => setComment(e.target.value)}
            />
            <p className="mt-1.5 text-left text-xs font-bold tabular-nums text-muted-foreground">
              {comment.length} / 2000
            </p>
          </div>
          <p className="inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
            <BadgeCheck className="h-4 w-4 text-emerald-600" />
            تقييمك هيتنشر باسمك كمستخدم موثّق في الصفحة الرئيسية بعد موافقة الإدارة.
          </p>
          <Button
            onClick={() => void handleSubmitReview()}
            disabled={!comment.trim() || busy}
            className="h-14 w-full gap-2 rounded-2xl bg-amber-500 text-lg font-black text-white shadow-lg shadow-amber-500/25 hover:bg-amber-600"
          >
            <SendHorizontal className="h-5 w-5" />
            {busy ? 'جاري الإرسال…' : 'إرسال التقييم'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
