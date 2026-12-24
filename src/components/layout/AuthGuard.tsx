
"use client";

import { useUser, useFirestore, useDoc, useMemoFirebase } from "@/firebase";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { doc, setDoc, serverTimestamp, deleteDoc } from "firebase/firestore";
import { Ban } from "lucide-react";
import { Button } from "../ui/button";
import { signOut, deleteUser } from "firebase/auth";
import { useAuth } from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { isAdminEmail } from "@/lib/constants";
import PhoneSetupPopup from "../features/account/PhoneSetupPopup";

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  const [isFinalizingDeletion, setIsFinalizingDeletion] = useState(false);

  const userDocRef = useMemoFirebase(() => 
    user ? doc(firestore, 'users', user.uid) : null,
  [user, firestore]);
  const { data: userProfile, isLoading: isProfileLoading } = useDoc<any>(userDocRef);

  const deletionDocRef = useMemoFirebase(() => 
    user ? doc(firestore, 'deletionRequests', user.uid) : null,
  [user, firestore]);
  const { data: deletionRequest, isLoading: isDeletionLoading } = useDoc<any>(deletionDocRef);

  useEffect(() => {
    if (user && deletionRequest && !isDeletionLoading) {
      const requestedAtRaw = deletionRequest.requestedAt;
      const requestedAt = requestedAtRaw?.toDate ? requestedAtRaw.toDate() : (requestedAtRaw ? new Date(requestedAtRaw) : null);
      if (!requestedAt) return;
      const now = new Date();
      const diffMs = now.getTime() - requestedAt.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      
      if (diffMs > 60000 && diffDays < 7) {
        deleteDoc(doc(firestore!, 'deletionRequests', user.uid)).then(() => {
           toast({ title: "أهلاً بك مجدداً!", description: "تم إلغاء طلب حذف حسابك." });
        });
      } else if (diffDays >= 7) {
        handleFinalDeletion();
      }
    }
  }, [user, deletionRequest, isDeletionLoading, firestore, toast]);

  const handleFinalDeletion = async () => {
    if (!user || !firestore) return;
    setIsFinalizingDeletion(true);
    try {
      await deleteDoc(doc(firestore, 'users', user.uid));
      await deleteDoc(doc(firestore, 'deletionRequests', user.uid));
      await deleteUser(user);
    } catch (e) {
      signOut(auth);
    } finally {
      setIsFinalizingDeletion(false);
    }
  };

  useEffect(() => {
    if (user && firestore && !deletionRequest) {
      const uRef = doc(firestore, 'users', user.uid);
      setDoc(uRef, {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || 'مستخدم جديد',
        photoURL: user.photoURL || '',
        lastLogin: serverTimestamp(),
      }, { merge: true }).catch(() => {});
    }
  }, [user, firestore, deletionRequest]);

  // بدون شاشة تحميل ابتدائية بطلب محمود: المحتوى يظهر مباشرة.
  if (isFinalizingDeletion) return null;

  const isSuperAdmin = isAdminEmail(user?.email, user?.emailVerified) || userProfile?.role === 'admin';

  if (user && userProfile?.isBlocked && !isSuperAdmin) {
    return (
      <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-slate-950 text-white p-6 text-center">
        <Ban className="w-12 h-12 text-rose-500 mb-6 animate-pulse" />
        <h1 className="text-4xl font-black mb-4">تم حظرك 🚫</h1>
        <Button onClick={() => signOut(auth)} className="rounded-2xl h-12 px-8 font-bold border-white/20">تسجيل الخروج</Button>
      </div>
    );
  }

  return (
    <>
      {user && <PhoneSetupPopup />}
      {children}
    </>
  );
}
