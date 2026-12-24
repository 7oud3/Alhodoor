"use client";

import { useCollection, useDoc, useFirestore, useUser, useMemoFirebase, useDatabase } from "@/firebase";
import { Student, AttendanceRecord, PaymentRecord, UserProfile, WorkingSchedule, PaymentConfig, ExamResult, GradePaymentPeriod } from "@/lib/definitions";
import { 
  collection, 
  addDoc, 
  doc, 
  serverTimestamp, 
  updateDoc, 
  deleteDoc, 
  query, 
  orderBy, 
  setDoc, 
  onSnapshot,
  getDocs,
  where,
  getDoc,
  writeBatch
} from "firebase/firestore";
import { ref, set, remove, get, update as rtdbUpdate } from "firebase/database";
import { format, parse, startOfMonth, addMonths, isBefore, isSameMonth } from 'date-fns';
import { useAdmin } from "@/hooks/use-admin";
import { useEffect, useState, useRef, useCallback } from "react";
import { notifyPlatformEvent } from '@/lib/telegram-events';
import { isAdminEmail } from '@/lib/constants';

/**
 * دالة ذكية لحساب كافة الشهور المطلوبة من مجموعة فترات زمنية
 * (منسوخة من OutstandingPayments للاتساق)
 */
const getAllRequiredMonths = (periods: GradePaymentPeriod[] | undefined): string[] => {
  if (!periods || !Array.isArray(periods) || periods.length === 0) return [];
  
  const allMonths = new Set<string>();
  const today = new Date();
  const currentMonthStart = startOfMonth(today);

  periods.forEach(period => {
    try {
      let startDate = parse(period.startMonth, 'yyyy-MM', new Date());
      let endDate = parse(period.endMonth, 'yyyy-MM', new Date());
      
      let limitDate = isBefore(endDate, currentMonthStart) ? endDate : currentMonthStart;

      let checkDate = startDate;
      while (isBefore(checkDate, limitDate) || isSameMonth(checkDate, limitDate)) {
        allMonths.add(format(checkDate, 'yyyy-MM'));
        checkDate = addMonths(checkDate, 1);
      }
    } catch (e) {
      console.error("Error parsing period:", period);
    }
  });
  
  return Array.from(allMonths).sort();
};

/**
 * دالة المزامنة الشاملة لرفع بيانات الطالب إلى بوابة الأهل (RTDB)
 */
export async function syncStudentPortal(firestore: any, rtdb: any, teacherId: string, studentId: string) {
    if (!firestore || !rtdb || !teacherId || !studentId) return false;

    try {
        // 1. جلب بيانات الطالب الأساسية
        const studentDoc = await getDoc(doc(firestore, `users/${teacherId}/students`, studentId));
        if (!studentDoc.exists()) return false;
        const studentData = studentDoc.data();

        // 2. جلب الحضور والمدفوعات والامتحانات بشكل متوازي للسرعة
        const [attendanceSnap, paymentsSnap, examsSnap, teacherDoc, configSnap] = await Promise.all([
            getDocs(query(collection(firestore, `users/${teacherId}/attendance`), where("studentId", "==", studentId))),
            getDocs(query(collection(firestore, `users/${teacherId}/payments`), where("studentId", "==", studentId))),
            getDocs(query(collection(firestore, `users/${teacherId}/exams`), where("studentId", "==", studentId))),
            getDoc(doc(firestore, 'users', teacherId)),
            getDoc(doc(firestore, `users/${teacherId}/config`, 'payments'))
        ]);

        const attendance = attendanceSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const payments = paymentsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const exams = examsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const teacherData = teacherDoc.exists() ? teacherDoc.data() : {};
        const paymentConfig = configSnap.exists() ? configSnap.data() as PaymentConfig : null;

        // 3. حساب المتأخرات المالية
        let outstandingMonths: string[] = [];
        const gradeConfig = paymentConfig?.grades?.[studentData.grade];
        if (gradeConfig && gradeConfig.periods) {
            const requiredMonths = getAllRequiredMonths(gradeConfig.periods);
            const paidMonths = payments.map((p: any) => p.month);
            outstandingMonths = requiredMonths.filter(m => !paidMonths.includes(m));
        }

        // 4. رفع البيانات للـ RTDB (البوابة العامة)
        const portalRef = ref(rtdb, `portal/${teacherId}/${studentId}`);
        await set(portalRef, {
            info: {
                name: studentData.name,
                grade: studentData.grade,
                teacherName: teacherData.displayName || 'المعلم',
                teacherPhone: teacherData.phone || '',
                teacherPhoto: teacherData.photoURL || '',
            },
            attendance: attendance.sort((a: any, b: any) => b.date.localeCompare(a.date)).slice(0, 50), // آخر 50 سجل فقط
            payments: payments.sort((a: any, b: any) => b.month.localeCompare(a.month)),
            exams: exams.sort((a: any, b: any) => b.date.localeCompare(a.date)),
            outstandingMonths,
            lastUpdate: new Date().toISOString()
        });

        return true;
    } catch (e) {
        console.error("Sync Error:", e);
        return false;
    }
}

const targetUidCache = new Map<string,string>();
export function useTargetUid() {
    const { user } = useUser();
    const firestore = useFirestore();
    const [targetUid, setTargetUid] = useState<string | undefined>(() => user ? targetUidCache.get(user.uid) : undefined);
    
    useEffect(() => {
        if (!user || !firestore) {
            setTargetUid(undefined);
            return;
        }
        
        const userRef = doc(firestore, 'users', user.uid);
        const unsubscribe = onSnapshot(userRef, (snap) => {
            if (snap.exists()) {
                const data = snap.data();
                if (data.isAssistant && data.assignedTeacherId) {
                    targetUidCache.set(user.uid, data.assignedTeacherId); setTargetUid(data.assignedTeacherId);
                } else {
                    targetUidCache.set(user.uid, user.uid); setTargetUid(user.uid);
                }
            }
        });
        
        return () => unsubscribe();
    }, [user, firestore]);
    
    return targetUid;
}

export function useAllUsers() {
  const firestore = useFirestore();
  const database = useDatabase();
  const { user } = useUser();
  const { isAdmin } = useAdmin();

  const usersQuery = useMemoFirebase(() => 
    (firestore && isAdmin && user) ? collection(firestore, 'users') : null,
  [isAdmin, firestore, user]);

  const { data: users, isLoading } = useCollection<UserProfile>(usersQuery);

  const toggleUserBlock = (userId: string, currentStatus: boolean) => {
    if (!isAdmin || !firestore) return;
    updateDoc(doc(firestore, 'users', userId), { isBlocked: !currentStatus });
    notifyPlatformEvent('admin_action', `${!currentStatus ? 'حظر' : 'فك حظر'} مستخدم`);
  };

  // مزامنة التوثيق لصفحة البروفايل العامة على RTDB: سجل verifiedUsers
  // (الأدمن بس يقدر يكتبه) + تحديث publicProfiles لو الصفحة موجودة أصلاً،
  // عشان ما نعملش صفحة بروفايل فاضية للي لسه ما فعّلهاش.
  const syncVerifiedBadge = async (userId: string, verified: boolean) => {
    if (!database || !isAdminEmail(user?.email, user?.emailVerified)) return;
    // البروفايل الأول عشان العلامة تظهر حتى لو قواعد verifiedUsers لسه ما اتنشرتش
    try {
      const snap = await get(ref(database, `publicProfiles/${userId}`));
      if (snap.exists() && !!snap.val()?.isVerified !== verified) {
        await rtdbUpdate(ref(database, `publicProfiles/${userId}`), { isVerified: verified });
      }
    } catch {}
    try {
      await rtdbUpdate(ref(database, `verifiedUsers/${userId}`), { isVerified: verified });
    } catch {}
  };

  // الحسابات الموثقة من قبل ما صفحة البروفايل تتعمل: زامن علامتها تلقائياً
  // أول ما الأدمن يفتح لوحته، من غير ما يحتاج يلغي التوثيق ويعيد تفعيله.
  const verifiedSignature = (users || []).map((u: any) => `${u.id}:${u.isVerified ? 1 : 0}`).join('|');
  const syncedSignatureRef = useRef('');
  useEffect(() => {
    if (!isAdmin || !database || !isAdminEmail(user?.email, user?.emailVerified) || !users?.length) return;
    if (syncedSignatureRef.current === verifiedSignature) return;
    syncedSignatureRef.current = verifiedSignature;
    (async () => {
      for (const u of users as any[]) {
        await syncVerifiedBadge(u.id, !!u.isVerified);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifiedSignature, isAdmin, database, user?.email]);

  const toggleUserVerify = async (userId: string, currentStatus: boolean) => {
    if (!isAdmin || !firestore) return;
    await updateDoc(doc(firestore, 'users', userId), { isVerified: !currentStatus });
    await syncVerifiedBadge(userId, !currentStatus);
    notifyPlatformEvent('admin_action', `${!currentStatus ? 'توثيق' : 'إلغاء توثيق'} مستخدم`);
  };

  return { users: users || [], isLoading, toggleUserBlock, toggleUserVerify };
}

export function useSchedule() {
  const firestore = useFirestore();
  const { user } = useUser();
  const targetUid = useTargetUid();
  const scheduleRef = useMemoFirebase(() => (firestore && targetUid && user) ? doc(firestore, `users/${targetUid}/config`, 'schedule') : null, [targetUid, firestore, user]);
  const { data: schedule, isLoading } = useDoc<WorkingSchedule>(scheduleRef);
  const updateSchedule = (data: Partial<WorkingSchedule>) => {
    if (!targetUid || !firestore || !scheduleRef) return;
    setDoc(scheduleRef, { ...data, updatedAt: serverTimestamp() }, { merge: true });
    notifyPlatformEvent('schedule_updated');
  };
  return { schedule, isLoading, updateSchedule };
}

export function useStudents() {
  const firestore = useFirestore();
  const rtdb = useDatabase();
  const { user } = useUser();
  const targetUid = useTargetUid();
  const studentsQuery = useMemoFirebase(() => (firestore && targetUid && user) ? query(collection(firestore, `users/${targetUid}/students`), orderBy("createdAt", "asc")) : null, [targetUid, firestore, user]);
  const { data: students, isLoading } = useCollection<Student>(studentsQuery);

  const addStudent = async (studentData: any) => {
    if (!targetUid || !firestore) return;
    await addDoc(collection(firestore, `users/${targetUid}/students`), { ...studentData, createdAt: serverTimestamp() });
    notifyPlatformEvent('student_added', studentData?.name ? `الطالب: ${studentData.name}` : undefined);
  };

  const updateStudent = async (studentId: string, studentData: Partial<Student>) => {
    if (!targetUid || !firestore) return;
    await updateDoc(doc(firestore, `users/${targetUid}/students`, studentId), studentData);
    notifyPlatformEvent('student_updated', studentData?.name ? `الطالب: ${studentData.name}` : undefined);
  };
  
  const deleteStudent = async (studentId: string) => {
    if (!targetUid || !firestore) return false;
    try {
      // حذف سجلات الطالب المرتبطة على دفعات حتى لا تترك بيانات يتيمة
      // تسبب مزامنة متكررة وتهنيجاً، ثم حذف الطالب وبوابة ولي الأمر.
      for (const sub of ['attendance', 'payments', 'exams']) {
        const snap = await getDocs(query(
          collection(firestore, `users/${targetUid}/${sub}`),
          where('studentId', '==', studentId),
        ));
        for (let i = 0; i < snap.docs.length; i += 400) {
          const batch = writeBatch(firestore);
          snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
      await deleteDoc(doc(firestore, `users/${targetUid}/students`, studentId));
      if (rtdb) await remove(ref(rtdb, `portal/${targetUid}/${studentId}`)).catch(() => {});
      notifyPlatformEvent('student_deleted');
      return true;
    } catch (e) {
      console.error('Delete student error:', e);
      return false;
    }
  };

  const forceSync = async (studentId: string) => {
    if (!targetUid || !firestore || !rtdb) return false;
    return await syncStudentPortal(firestore, rtdb, targetUid, studentId);
  };

  return { students: students || [], isLoading, addStudent, updateStudent, deleteStudent, forceSync };
}

export function useAttendance() {
  const firestore = useFirestore();
  const { user } = useUser();
  const targetUid = useTargetUid();
  const attendanceQuery = useMemoFirebase(() => (firestore && targetUid && user) ? collection(firestore, `users/${targetUid}/attendance`) : null, [targetUid, firestore, user]);
  const { data: attendance, isLoading } = useCollection<AttendanceRecord>(attendanceQuery);

  const addAttendance = async (studentId: string, status: 'present' | 'absent' = 'present') => {
    if (!targetUid || !firestore) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    await addDoc(collection(firestore, `users/${targetUid}/attendance`), { studentId, date: today, status, createdAt: serverTimestamp() });
    notifyPlatformEvent('attendance_recorded', status === 'present' ? 'حضور' : 'غياب');
  };

  const markAbsentees = async (grade: string, studentsInGroup: Student[]) => {
    if (!targetUid || !firestore || studentsInGroup.length === 0) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    
    // جلب الحضور المسجل اليوم فعلياً
    const querySnapshot = await getDocs(query(
        collection(firestore, `users/${targetUid}/attendance`), 
        where("date", "==", today)
    ));
    const attendedIds = new Set(querySnapshot.docs.map(d => d.data().studentId));

    // رصد الطلاب الذين ينتمون للمجموعة ولم يسجلوا حضوراً
    const absentees = studentsInGroup.filter(s => !attendedIds.has(s.id));

    if (absentees.length) notifyPlatformEvent('absentees_marked', `المجموعة: ${grade} — عدد الغائبين: ${absentees.length}`);
    for (const student of absentees) {
        await addDoc(collection(firestore, `users/${targetUid}/attendance`), { 
            studentId: student.id, 
            date: today, 
            status: 'absent', 
            createdAt: serverTimestamp() 
        });
    }
  };
  
  return { attendance: attendance || [], isLoading, addAttendance, markAbsentees };
}

export function usePayments() {
    const firestore = useFirestore();
    const { user } = useUser();
    const targetUid = useTargetUid();
    const paymentsQuery = useMemoFirebase(() => (firestore && targetUid && user) ? collection(firestore, `users/${targetUid}/payments`) : null, [targetUid, firestore, user]);
    const { data: payments, isLoading } = useCollection<PaymentRecord>(paymentsQuery);

    const addPayment = async (paymentData: any) => {
        if (!targetUid || !firestore) return;
        await addDoc(collection(firestore, `users/${targetUid}/payments`), { ...paymentData, date: format(new Date(), 'yyyy-MM-dd'), createdAt: serverTimestamp() });
        notifyPlatformEvent('payment_recorded', paymentData?.amount ? `المبلغ: ${paymentData.amount} جنيه${paymentData.month ? ` — شهر ${paymentData.month}` : ''}` : undefined);
    };

    return { payments: payments || [], isLoading, addPayment };
}

export function useExams() {
  const firestore = useFirestore();
  const { user } = useUser();
  const targetUid = useTargetUid();
  const examsQuery = useMemoFirebase(() => (firestore && targetUid && user) ? query(collection(firestore, `users/${targetUid}/exams`), orderBy("createdAt", "desc")) : null, [targetUid, firestore, user]);
  const { data: exams, isLoading } = useCollection<ExamResult>(examsQuery);

  const addExamResult = async (examData: any) => {
    if (!targetUid || !firestore) return;
    await addDoc(collection(firestore, `users/${targetUid}/exams`), { ...examData, createdAt: serverTimestamp() });
    notifyPlatformEvent('exam_added', examData?.subject ? `المادة: ${examData.subject}` : undefined);
  };

  const deleteExamResult = (id: string) => {
    if (!targetUid || !firestore) return;
    deleteDoc(doc(firestore, `users/${targetUid}/exams`, id));
    notifyPlatformEvent('exam_deleted');
  };

  return { exams: exams || [], isLoading, addExamResult, deleteExamResult };
}

export function usePaymentSettings() {
  const firestore = useFirestore();
  const { user } = useUser();
  const targetUid = useTargetUid();
  const settingsRef = useMemoFirebase(() => (firestore && targetUid && user) ? doc(firestore, `users/${targetUid}/config`, 'payments') : null, [targetUid, firestore, user]);
  const { data: settings, isLoading } = useDoc<PaymentConfig>(settingsRef);
  const updateGradeSettings = (grade: string, data: any) => {
    if (!targetUid || !firestore || !settingsRef) return;
    const newGrades = { ...(settings?.grades || {}) };
    newGrades[grade] = data;
    setDoc(settingsRef, { grades: newGrades, updatedAt: serverTimestamp() }, { merge: true });
    notifyPlatformEvent('grade_settings_updated', `الصف: ${grade}`);
  };
  return { settings, isLoading, updateGradeSettings };
}

export function useStudentIdSettings() {
  const firestore = useFirestore();
  const { user } = useUser();
  const targetUid = useTargetUid();
  const ref = useMemoFirebase(() => (firestore && targetUid && user) ? doc(firestore, 'users', targetUid) : null, [targetUid, firestore, user]);
  const { data: profile, isLoading } = useDoc<UserProfile>(ref);
  const setStudentIdType = async (studentIdType: 'numbers' | 'symbols') => {
    if (!ref) return;
    await setDoc(ref, { studentIdType }, { merge: true });
  };
  return { studentIdType: profile?.studentIdType || 'numbers', setStudentIdType, isLoading };
}

/** رفع بيانات كل الطلاب إلى بوابة الأهل دفعة واحدة */
export async function syncAllStudentsPortal(firestore: any, rtdb: any, teacherId: string) {
  if (!firestore || !rtdb || !teacherId) return { ok: 0, total: 0 };
  const snap = await getDocs(collection(firestore, `users/${teacherId}/students`));
  let ok = 0;
  // مزامنة متوازية محدودة بدل طالب ورا طالب (كانت بتطوّل وتعلّق الواجهة)
  const docs = snap.docs;
  for (let i = 0; i < docs.length; i += 5) {
    const results = await Promise.all(docs.slice(i, i + 5).map((d) => syncStudentPortal(firestore, rtdb, teacherId, d.id)));
    ok += results.filter(Boolean).length;
  }
  return { ok, total: snap.docs.length };
}

/**
 * مزامنة دورية هادية: طول ما المعلم فاتح حسابه، أي جديد في الطلاب/الحضور/
 * المدفوعات/الامتحانات/إعدادات الرسوم بيتجمع ويترفع لبوابة الأهل مرة
 * كل دقيقة بالكتير، عشان منستهلكش باقة Firebase المجانية في قراءات
 * وكتابات متكررة مع كل تعديل صغير. المستمعات نفسها مش بتعمل polling؛
 * هي بتشتغل بس لما البيانات تتغير فعلاً، والرفع هو اللي بيتبطأ ويتجمع.
 * وزر «رفع الكل» اليدوي بيرفع فوراً في أي وقت من غير انتظار.
 */
export const PORTAL_SYNC_INTERVAL_MS = 60_000;
export function useLivePortalSync() {
  const firestore = useFirestore();
  const rtdb = useDatabase();
  const { user } = useUser();
  const targetUid = useTargetUid();
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const runningRef = useRef(false);
  const dirtyRef = useRef(false);
  const lastAutoSyncRef = useRef(0);

  const syncAll = useCallback(async () => {
    if (!firestore || !rtdb || !targetUid) return { ok: 0, total: 0 };
    if (runningRef.current) { dirtyRef.current = true; return { ok: 0, total: 0 }; }
    runningRef.current = true;
    setIsSyncing(true);
    try {
      let result = await syncAllStudentsPortal(firestore, rtdb, targetUid);
      while (dirtyRef.current) {
        dirtyRef.current = false;
        result = await syncAllStudentsPortal(firestore, rtdb, targetUid);
      }
      lastAutoSyncRef.current = Date.now();
      setLastSync(new Date());
      return result;
    } finally {
      runningRef.current = false;
      setIsSyncing(false);
    }
  }, [firestore, rtdb, targetUid]);

  useEffect(() => {
    if (!firestore || !rtdb || !user || !targetUid) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const pending = new Set<string>();
    let syncAllPending = false;
    const flush = async () => {
      timer = null;
      // التبويب مخفي؟ نأجل الرفع لحد ما يرجع ظاهر، توفيراً لباقة Firebase.
      if (typeof document !== 'undefined' && document.hidden) {
        timer = setTimeout(flush, PORTAL_SYNC_INTERVAL_MS);
        return;
      }
      lastAutoSyncRef.current = Date.now();
      if (syncAllPending) { syncAllPending = false; pending.clear(); await syncAll(); return; }
      const ids = Array.from(pending); pending.clear();
      if (!ids.length) return;
      setIsSyncing(true);
      try {
        for (const id of ids) await syncStudentPortal(firestore, rtdb, targetUid, id);
        setLastSync(new Date());
      } finally {
        setIsSyncing(false);
      }
    };
    // تجميع التعديلات: أول تعديل بيفتح نافذة دقيقة، وكل اللي ييجي
    // جواها بيترفع معاه دفعة واحدة، ومفيش رفعين تلقائيين أقرب من دقيقة.
    const schedule = () => {
      if (timer) return;
      const sinceLast = Date.now() - lastAutoSyncRef.current;
      const delay = Math.max(PORTAL_SYNC_INTERVAL_MS - sinceLast, 0) || PORTAL_SYNC_INTERVAL_MS;
      timer = setTimeout(flush, delay);
    };
    // تجاهل أول لقطة لكل مستمع (البيانات الموجودة أصلاً) ومزامنة المتغير فقط
    const watch = (refObj: any, pick: (d: any) => string | null) => {
      let first = true;
      return onSnapshot(refObj, (snap: any) => {
        if (first) { first = false; return; }
        if (snap.docChanges) {
          snap.docChanges().forEach((c: any) => { const id = pick(c.doc); if (id) pending.add(id); else syncAllPending = true; });
        } else syncAllPending = true;
        schedule();
      }, () => {});
    };
    const unsubs = [
      watch(collection(firestore, `users/${targetUid}/students`), (d: any) => d.id),
      watch(collection(firestore, `users/${targetUid}/attendance`), (d: any) => d.data()?.studentId || null),
      watch(collection(firestore, `users/${targetUid}/payments`), (d: any) => d.data()?.studentId || null),
      watch(collection(firestore, `users/${targetUid}/exams`), (d: any) => d.data()?.studentId || null),
      watch(doc(firestore, `users/${targetUid}/config`, 'payments'), () => null),
    ];
    return () => { if (timer) clearTimeout(timer); unsubs.forEach(u => u()); };
  }, [firestore, rtdb, user, targetUid, syncAll]);

  return { syncAll, isSyncing, lastSync };
}
