
'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Award, History, TrendingUp, Trophy, Target, Users } from 'lucide-react';
import { useExams, useStudents } from '@/hooks/use-app-data';
import ExamRecorder from "./ExamRecorder";
import ExamHistory from "./ExamHistory";

interface ExamDashboardProps {
  gradeFilter?: string;
}

export default function ExamDashboard({ gradeFilter }: ExamDashboardProps) {
  const { exams } = useExams();
  const { students } = useStudents();
  const rows = exams.map((x:any)=>({x,s:students.find((s:any)=>s.id===x.studentId),pct:x.totalScore?Math.round(x.score/x.totalScore*100):0})).filter((r:any)=>r.s&&(!gradeFilter||r.s.grade===gradeFilter));
  const avg = rows.length?Math.round(rows.reduce((a:any,r:any)=>a+r.pct,0)/rows.length):0;
  const top = [...rows].sort((a:any,b:any)=>b.pct-a.pct)[0];
  const excellent = rows.filter((r:any)=>r.pct>=85).length;
  const needHelp = rows.filter((r:any)=>r.pct<50).length;
  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[['متوسط النتائج',avg+'%',Target,'text-indigo-600 bg-indigo-500/10'],['نتائج مسجلة',rows.length,Award,'text-blue-600 bg-blue-500/10'],['ممتاز 85%+',excellent,Trophy,'text-emerald-600 bg-emerald-500/10'],['محتاج متابعة',needHelp,Users,'text-rose-600 bg-rose-500/10']].map(([label,value,Icon,cls]:any)=>(
            <div key={label} className="app-card p-5"><span className={`inline-flex p-2.5 rounded-2xl ${cls}`}><Icon className="h-5 w-5"/></span><p className="text-3xl font-black mt-3">{value}</p><p className="font-bold text-muted-foreground text-sm">{label}</p></div>
          ))}
        </div>
        {top && <div className="rounded-[2rem] bg-gradient-to-l from-indigo-600 to-blue-500 text-white p-6 flex items-center gap-4 shadow-xl shadow-indigo-500/20"><Trophy className="h-10 w-10 shrink-0"/><div><p className="font-black text-xl">الأول: {top.s.name} — {top.pct}%</p><p className="font-bold text-white/80">أعلى نتيجة مسجلة{gradeFilter?` في ${gradeFilter}`:''}، شجّعه وكافئه قدام زمايله.</p></div></div>}
        <Tabs defaultValue="recorder" className="w-full">
            <TabsList className="bg-slate-100 p-1 rounded-2xl mb-8 w-full flex h-auto overflow-x-auto justify-start border">
                <TabsTrigger value="recorder" className="rounded-xl py-3 font-black flex-1 gap-2 whitespace-nowrap data-[state=active]:bg-white data-[state=active]:shadow-sm">
                    <Award className="h-4 w-4" />
                    تسجيل درجات جديدة
                </TabsTrigger>
                <TabsTrigger value="history" className="rounded-xl py-3 font-black flex-1 gap-2 whitespace-nowrap data-[state=active]:bg-white data-[state=active]:shadow-sm">
                    <History className="h-4 w-4" />
                    سجل نتائج الصف
                </TabsTrigger>
            </TabsList>
            
            <TabsContent value="recorder">
                <Card className="border-0 shadow-xl rounded-[2.5rem] overflow-hidden bg-white">
                    <CardHeader className="bg-indigo-50/50 border-b p-8">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-indigo-500 text-white rounded-2xl shadow-lg shadow-indigo-500/20">
                                <Award className="h-5 w-5" />
                            </div>
                            <div>
                                <CardTitle className="text-2xl font-black">تسجيل نتيجة امتحان</CardTitle>
                                <CardDescription>أدخل بيانات الامتحان والدرجة المحققة لكل طالب.</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-8">
                        <ExamRecorder gradeFilter={gradeFilter} />
                    </CardContent>
                </Card>
            </TabsContent>

            <TabsContent value="history">
                <Card className="border-0 shadow-xl rounded-[2.5rem] overflow-hidden bg-white">
                     <CardHeader className="bg-slate-50/50 border-b p-8">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-indigo-500 text-white rounded-2xl shadow-lg shadow-indigo-500/20">
                                <TrendingUp className="h-5 w-5" />
                            </div>
                            <div>
                                <CardTitle className="text-2xl font-black text-slate-800">سجل النتائج الأكاديمية</CardTitle>
                                <CardDescription>استعرض كافة الدرجات المسجلة لطلاب هذا الصف.</CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <ExamHistory gradeFilter={gradeFilter} />
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
    </div>
  );
}
