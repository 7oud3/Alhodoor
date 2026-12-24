
'use client';

import { useUser, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, onSnapshot, collectionGroup, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { useEffect, useState, useMemo } from 'react';
import { PageHeader, PageHeaderTitle, PageHeaderDescription } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2, Star, Users, UserCircle, Database, Settings, BadgeCheck, ShieldCheck, Zap, Wallet, Trash2, MessageSquare, Newspaper, Megaphone, TicketPercent, Landmark, SlidersHorizontal, ChevronLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { isSuperAdminEmail } from '@/lib/constants';
import { useAdmin } from '@/hooks/use-admin';
import { Input } from '@/components/ui/input';
import Link from 'next/link';
import { useAllUsers } from '@/hooks/use-app-data';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts';
import AdminControls from '@/components/admin/AdminControls';

export default function AdminPage() {
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  
  const [allStudentsCount, setAllStudentsCount] = useState(0);
  const [deletionRequests, setDeletionRequests] = useState<any[]>([]);
  const { users, isLoading: usersLoading, toggleUserBlock, toggleUserVerify } = useAllUsers();

  const { isAdmin, isSuperAdmin } = useAdmin();
  const [search, setSearch] = useState('');
  const [finance, setFinance] = useState({ payments: 0, revenue: 0, withdrawalsPending: 0, attendance: 0, exams: 0 });
  const [payDocs, setPayDocs] = useState<any[]>([]);
  const [attDocs, setAttDocs] = useState<any[]>([]);

  useEffect(() => {
    if (isUserLoading || !isAdmin || !firestore) return;
    
    const unsubStudents = onSnapshot(collectionGroup(firestore, 'students'), (snap) => {
      setAllStudentsCount(snap.size);
    });
    
    const unsubDeletions = onSnapshot(collection(firestore, 'deletionRequests'), (snap) => {
      setDeletionRequests(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    const unsubPayments = onSnapshot(collection(firestore, 'payments'), (snap) => {
      const revenue = snap.docs.reduce((sum, d) => sum + (Number(d.data().amount) || 0), 0);
      setFinance(f => ({ ...f, payments: snap.size, revenue })); setPayDocs(snap.docs.map(d=>d.data()));
    }, () => {});
    const unsubWithdrawals = onSnapshot(collection(firestore, 'withdrawalRequests'), (snap) => {
      setFinance(f => ({ ...f, withdrawalsPending: snap.docs.filter(d => d.data().status === 'pending').length }));
    }, () => {});
    const unsubAttendance = onSnapshot(collectionGroup(firestore, 'attendance'), (snap) => {
      setFinance(f => ({ ...f, attendance: snap.size })); setAttDocs(snap.docs.map(d=>d.data()));
    }, () => {});
    const unsubExams = onSnapshot(collectionGroup(firestore, 'exams'), (snap) => {
      setFinance(f => ({ ...f, exams: snap.size }));
    }, () => {});
    return () => { unsubStudents(); unsubDeletions(); unsubPayments(); unsubWithdrawals(); unsubAttendance(); unsubExams(); };
  }, [firestore, isAdmin, isUserLoading]);

  if (isUserLoading || !isAdmin) return <div className="flex justify-center items-center h-screen"><Loader2 className="animate-spin" /></div>;

  const verifiedCount = users.filter(u => u.isVerified).length;
  const toDate = (v:any) => v?.toDate ? v.toDate() : (v ? new Date(v) : null);
  const attChart = Array.from({length:14},(_,i)=>{ const d=new Date(); d.setDate(d.getDate()-(13-i)); const key=d.toISOString().slice(0,10);
    const day=attDocs.filter(a=>String(a.date||'').slice(0,10)===key);
    return { name: d.toLocaleDateString('ar-EG',{day:'numeric',month:'numeric'}), 'حاضر': day.filter(a=>a.status!=='absent').length, 'غائب': day.filter(a=>a.status==='absent').length }; });
  const revChart = Array.from({length:6},(_,i)=>{ const d=new Date(); d.setMonth(d.getMonth()-(5-i)); const key=d.toISOString().slice(0,7);
    return { name: d.toLocaleDateString('ar-EG',{month:'long'}), 'الإيرادات': payDocs.filter(x=>{const dt=toDate(x.createdAt||x.date); return dt && dt.toISOString().slice(0,7)===key;}).reduce((a,x)=>a+(Number(x.amount)||0),0) }; });
  const compChart = [ {name:'معلمين', value: users.filter(u=>!u.isAssistant).length}, {name:'مساعدين', value: users.filter(u=>u.isAssistant).length}, {name:'موثقة', value: verifiedCount}, {name:'محظورة', value: users.filter(u=>u.isBlocked).length} ].filter(x=>x.value>0);

  return (
    <div className="flex flex-col gap-8 pb-20 max-w-7xl mx-auto px-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <PageHeader className="border-0 pb-0">
          <div className="flex items-center gap-3 text-primary mb-2">
            <div className="p-3 bg-primary/10 rounded-2xl">
               <ShieldCheck className="h-6 w-6" />
            </div>
            <PageHeaderTitle className="text-3xl font-black">لوحة التحكم العليا</PageHeaderTitle>
          </div>
          <PageHeaderDescription>إدارة المعلمين، الطلاب، وإعدادات المنصة.</PageHeaderDescription>
        </PageHeader>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => router.push('/admin/withdrawals')} className="rounded-xl font-bold gap-2 h-11 border-primary/20">
              <Wallet className="h-4 w-4" /> طلبات السحب
          </Button>
          <Button variant="outline" onClick={() => router.push('/admin/reviews')} className="rounded-xl font-bold gap-2 h-11 border-primary/20">
              <Star className="h-4 w-4" /> التقييمات
          </Button>
          <Button variant="outline" onClick={() => router.push('/admin/settings')} className="rounded-xl font-bold gap-2 h-11 border-primary/20">
              <Settings className="h-4 w-4" /> الإعدادات
          </Button>
          <Button onClick={() => router.push('/')} className="rounded-xl font-bold gap-2 h-11">
              <ArrowLeft className="h-4 w-4" /> الرئيسية
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label="المعلمين" value={users.filter(u => !u.isAssistant).length} icon={UserCircle} color="text-purple-500" bg="bg-purple-50" />
        <StatCard label="حسابات موثقة" value={verifiedCount} icon={BadgeCheck} color="text-emerald-500" bg="bg-emerald-50" />
        <StatCard label="إجمالي الطلاب" value={allStudentsCount} icon={Users} color="text-blue-500" bg="bg-blue-50" />
        <StatCard label="الأدمن" value={users.filter(u => u.role === 'admin' || isSuperAdminEmail(u.email)).length} icon={ShieldCheck} color="text-amber-500" bg="bg-amber-50" />
        <StatCard label="إيرادات الاشتراكات (ج.م)" value={finance.revenue} icon={Wallet} color="text-emerald-500" bg="bg-emerald-50" />
        <StatCard label="سحب معلّق" value={finance.withdrawalsPending} icon={Wallet} color="text-rose-500" bg="bg-rose-50" />
        <StatCard label="سجلات حضور" value={finance.attendance} icon={Database} color="text-indigo-500" bg="bg-indigo-50" />
        <StatCard label="امتحانات" value={finance.exams} icon={Zap} color="text-orange-500" bg="bg-orange-50" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-0 shadow-sm rounded-3xl bg-white"><CardContent className="p-6">
          <h3 className="font-black mb-4">الحضور آخر 14 يوم</h3>
          <div dir="ltr" className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={attChart}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" fontSize={11}/><YAxis allowDecimals={false}/><Tooltip/><Legend/><Bar dataKey="حاضر" fill="#2563eb" radius={[6,6,0,0]}/><Bar dataKey="غائب" fill="#f43f5e" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div>
        </CardContent></Card>
        <Card className="border-0 shadow-sm rounded-3xl bg-white"><CardContent className="p-6">
          <h3 className="font-black mb-4">إيرادات الاشتراكات آخر 6 شهور (ج.م)</h3>
          <div dir="ltr" className="h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={revChart}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" fontSize={11}/><YAxis/><Tooltip/><Line type="monotone" dataKey="الإيرادات" stroke="#059669" strokeWidth={3} dot={{r:4}}/></LineChart></ResponsiveContainer></div>
        </CardContent></Card>
        <Card className="border-0 shadow-sm rounded-3xl bg-white lg:col-span-2"><CardContent className="p-6">
          <h3 className="font-black mb-4">توزيع الحسابات</h3>
          <div dir="ltr" className="h-64"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={compChart} dataKey="value" nameKey="name" outerRadius={90} label>{compChart.map((_,i)=><Cell key={i} fill={['#2563eb','#7c3aed','#059669','#f43f5e'][i%4]}/>)}</Pie><Tooltip/><Legend/></PieChart></ResponsiveContainer></div>
        </CardContent></Card>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary/10 text-primary rounded-2xl"><SlidersHorizontal className="h-5 w-5" /></div>
          <div>
            <h2 className="text-xl font-black">أقسام التحكم</h2>
            <p className="text-xs font-bold text-muted-foreground">كل أدوات الإدارة مجمعة بشكل منظم</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            { title: 'المالية', desc: 'السحب والإيرادات والعروض', icon: Landmark, tone: 'bg-emerald-50 text-emerald-600', items: [['/admin/withdrawals', 'طلبات السحب', Wallet], ['/admin/promo', 'أكواد الخصم', TicketPercent]] },
            { title: 'المحتوى', desc: 'المدونة والإعلانات', icon: Newspaper, tone: 'bg-blue-50 text-blue-600', items: [['/admin/blog', 'إدارة المدونة', Newspaper], ['/admin/ads', 'إدارة الإعلانات', Megaphone]] },
            { title: 'التواصل', desc: 'رسائل المستخدمين والدعم', icon: MessageSquare, tone: 'bg-violet-50 text-violet-600', items: [['/admin/messages', 'رسائل التواصل', MessageSquare]] },
            { title: 'النظام', desc: 'إعدادات المنصة العامة', icon: Settings, tone: 'bg-amber-50 text-amber-600', items: [['/admin/settings', 'إعدادات المنصة', Settings]] },
          ].map((section: any) => (
            <Card key={section.title} className="border-0 shadow-sm rounded-3xl bg-white overflow-hidden hover:shadow-lg transition-all">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-2xl ${section.tone}`}><section.icon className="h-6 w-6" /></div>
                  <div>
                    <h3 className="font-black">{section.title}</h3>
                    <p className="text-[11px] font-bold text-muted-foreground">{section.desc}</p>
                  </div>
                </div>
                <div className="space-y-2">
                  {section.items.map(([href, label, Icon]: any) => (
                    <Button key={href} variant="outline" asChild className="w-full justify-between rounded-2xl font-black h-11 border-primary/15 hover:border-primary/40">
                      <Link href={href}><span className="flex items-center gap-2"><Icon className="h-4 w-4" />{label}</span><ChevronLeft className="h-4 w-4 opacity-50" /></Link>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

       <Tabs defaultValue="users" className="w-full">
            <TabsList className="bg-slate-100 p-1.5 rounded-2xl mb-8 w-full flex overflow-x-auto justify-start h-auto gap-1">
                <TabsTrigger value="users" className="rounded-xl px-8 py-3 font-black flex-1 sm:flex-initial">إدارة المعلمين</TabsTrigger>
                <TabsTrigger value="deletions" className="rounded-xl px-8 py-3 font-black flex-1 sm:flex-initial">طلبات حذف الحساب ({deletionRequests.length})</TabsTrigger>
                <TabsTrigger value="controls" className="rounded-xl px-8 py-3 font-black flex-1 sm:flex-initial">تحكم موسع</TabsTrigger>
                <TabsTrigger value="teacher-uids" className="rounded-xl px-8 py-3 font-black flex-1 sm:flex-initial">سجلات البيانات</TabsTrigger>
            </TabsList>
            
            <TabsContent value="users">
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث بالاسم أو الإيميل..." className="mb-4 rounded-2xl h-12 font-bold bg-white" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {users.filter(u => !search || (u.displayName || '').includes(search) || (u.email || '').toLowerCase().includes(search.toLowerCase())).map((u) => (
                        <UserCard key={u.id} user={u} toggleBlock={toggleUserBlock} toggleVerify={toggleUserVerify}
                          isSuperAdmin={isSuperAdmin}
                          toggleRole={() => firestore && updateDoc(doc(firestore, 'users', u.id), { role: u.role === 'admin' ? 'user' : 'admin' })} />
                    ))}
                </div>
            </TabsContent>


            <TabsContent value="deletions">
                {deletionRequests.length === 0 ? (
                    <Card className="border-0 shadow-sm p-10 text-center rounded-3xl bg-white font-bold text-muted-foreground">مفيش طلبات حذف حساب حالياً.</Card>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {deletionRequests.map((r) => {
                            const requestedAt = r.requestedAt?.toDate ? r.requestedAt.toDate() : null;
                            const deleteAfter = r.deleteAfter?.toDate ? r.deleteAfter.toDate() : (requestedAt ? new Date(requestedAt.getTime() + 7*24*60*60*1000) : null);
                            return (
                            <Card key={r.id} className="border-0 shadow-sm rounded-3xl bg-rose-50 border border-rose-100">
                                <CardContent className="p-6 space-y-2">
                                    <h4 className="font-black flex items-center gap-2"><Trash2 className="h-5 w-5 text-rose-500" />{r.displayName || 'معلم'}</h4>
                                    <p className="text-sm font-semibold text-muted-foreground" dir="ltr">{r.email || r.id}</p>
                                    <p className="font-bold">سبب الحذف: {r.reason || 'غير مذكور'}</p>
                                    {requestedAt && <p className="text-sm font-semibold text-muted-foreground">اتطلب: {requestedAt.toLocaleString('ar-EG')}</p>}
                                    {deleteAfter && <p className="text-sm font-black text-rose-600">الحذف التلقائي: {deleteAfter.toLocaleString('ar-EG')} لو مسجلش دخول</p>}
                                    <Button variant="outline" className="w-full rounded-xl font-black h-10" onClick={() => firestore && deleteDoc(doc(firestore, 'deletionRequests', r.id))}>إلغاء طلب الحذف</Button>
                                </CardContent>
                            </Card>);
                        })}
                    </div>
                )}
            </TabsContent>
            <TabsContent value="controls"><AdminControls users={users} /></TabsContent>
            <TabsContent value="teacher-uids">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {users.filter(u => !u.isAssistant).map(u => (
                        <Card key={u.id} className="border-0 shadow-sm p-6 text-center rounded-3xl group hover:shadow-lg transition-all bg-white">
                            <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:bg-primary/10 transition-all">
                                <Database className="h-6 w-6 text-primary/40 group-hover:text-primary transition-all" />
                            </div>
                            <h4 className="text-xs font-black mb-1 truncate">{u.displayName}</h4>
                            <code className="text-[8px] block mb-4 truncate font-mono text-slate-400">{u.uid}</code>
                            <Button asChild className="w-full rounded-xl h-10 font-bold text-[10px]"><Link href={`/admin/teacher/${u.uid}`}>عرض السجلات</Link></Button>
                        </Card>
                    ))}
                </div>
            </TabsContent>
        </Tabs>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="border-0 shadow-sm rounded-3xl overflow-hidden bg-white">
            <CardContent className="p-6 flex items-center gap-4">
                <div className={`p-3 rounded-2xl ${bg} ${color}`}>
                    <Icon className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</div>
                  <div className="text-2xl font-black tabular-nums">{value}</div>
                </div>
            </CardContent>
        </Card>
    );
}

function UserCard({ user, toggleBlock, toggleVerify, isSuperAdmin, toggleRole }: any) {
    const isMainAdmin = isSuperAdminEmail(user.email);
    return (
        <Card className={`border-0 shadow-sm rounded-3xl ${user.isBlocked ? 'bg-rose-50 border border-rose-100' : 'bg-white'}`}>
            <CardContent className="p-6 flex flex-col items-center gap-4 text-center">
                <div className="relative">
                <Avatar className="h-20 w-20 border-2 border-white shadow-md">
                    <AvatarImage src={user.photoURL} />
                    <AvatarFallback className="bg-slate-100 font-bold">{user.displayName?.substring(0, 1)}</AvatarFallback>
                </Avatar>
                {user.isVerified && <div className="absolute -top-1 -right-1 bg-white rounded-full p-0.5 shadow-sm"><BadgeCheck className="h-6 w-6 fill-blue-500 text-white" /></div>}
                </div>
                <div className="w-full overflow-hidden">
                <h4 className="font-black text-slate-800 truncate">{user.displayName}</h4>
                <p className="text-[10px] text-muted-foreground truncate font-medium">{user.email}</p>
                </div>
                {(isMainAdmin || user.role === 'admin') && (
                  <Badge className="rounded-full font-black">{isMainAdmin ? 'الأدمن الرئيسي' : 'أدمن'}</Badge>
                )}
                <div className="flex flex-col gap-2 w-full pt-2 border-t border-dashed">
                <Button asChild className="w-full rounded-xl font-black h-10 text-[11px]"><Link href={`/admin/teacher/${user.id}`}>التحكم الكامل والإحصائيات</Link></Button>
                {isSuperAdmin && !isMainAdmin && (
                  <Button variant="outline" onClick={toggleRole} className="w-full rounded-xl font-black h-9 text-[10px] border-amber-300">
                    {user.role === 'admin' ? 'تنزيل لمستخدم' : 'ترقية لأدمن'}
                  </Button>
                )}
                <Button variant="outline" onClick={() => toggleVerify(user.id, !!user.isVerified)} className="w-full rounded-xl font-black h-9 text-[10px]">
                    {user.isVerified ? "إلغاء التوثيق" : "توثيق الحساب"}
                </Button>
                {!isMainAdmin && <Button variant="outline" onClick={() => toggleBlock(user.id, !!user.isBlocked)} className="w-full rounded-xl font-black h-9 text-[10px]">
                    {user.isBlocked ? "إلغاء الحظر" : "حظر المستخدم"}
                </Button>}
                </div>
            </CardContent>
        </Card>
    );
}
