'use client';
import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { useUser, useFirestore } from '@/firebase';
import { isAdminEmail, isSuperAdminEmail } from '@/lib/constants';

/** صلاحية الأدمن: الأدمن الرئيسي/إيميلات الإدارة، أو role:'admin' في مستند المستخدم. */
export function useAdmin() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const [roleAdmin, setRoleAdmin] = useState(false);
  const [roleLoading, setRoleLoading] = useState(true);
  useEffect(() => {
    if (!user || !firestore) { setRoleAdmin(false); setRoleLoading(false); return; }
    const unsub = onSnapshot(doc(firestore, 'users', user.uid),
      (snap) => { setRoleAdmin(snap.data()?.role === 'admin'); setRoleLoading(false); },
      () => { setRoleAdmin(false); setRoleLoading(false); });
    return unsub;
  }, [user, firestore]);
  const isSuperAdmin = isSuperAdminEmail(user?.email, user?.emailVerified);
  const isAdmin = isAdminEmail(user?.email, user?.emailVerified) || roleAdmin;
  return { user, isAdmin, isSuperAdmin, isLoading: isUserLoading || roleLoading };
}
