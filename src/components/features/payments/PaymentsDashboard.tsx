
"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CreditCard, AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { useState } from 'react';
import PaymentTracker from "./PaymentTracker";
import OutstandingPayments from "./OutstandingPayments";
import PaymentRecords, { currentMonthKey } from "./PaymentRecords";

interface PaymentsDashboardProps {
  gradeFilter?: string;
}

export default function PaymentsDashboard({ gradeFilter }: PaymentsDashboardProps) {
  const [recordMonth, setRecordMonth] = useState(currentMonthKey());
  return (
    <div className="flex flex-col gap-6">
        <Tabs defaultValue="tracker" className="w-full">
            <TabsList className="bg-slate-100 p-1 rounded-2xl mb-6 w-full flex h-auto overflow-x-auto justify-start">
                <TabsTrigger value="tracker" className="rounded-xl py-3 font-black flex-1 gap-2 whitespace-nowrap">
                <CreditCard className="h-4 w-4" />
                تسجيل دفعة
                </TabsTrigger>
                <TabsTrigger value="paid" className="rounded-xl py-3 font-black flex-1 gap-2 whitespace-nowrap">
                <CheckCircle2 className="h-4 w-4" />
                سجل اللي دفع
                </TabsTrigger>
                <TabsTrigger value="unpaid" className="rounded-xl py-3 font-black flex-1 gap-2 whitespace-nowrap">
                <XCircle className="h-4 w-4" />
                سجل اللي لسه
                </TabsTrigger>
                <TabsTrigger value="outstanding" className="rounded-xl py-3 font-black flex-1 gap-2 whitespace-nowrap">
                <AlertCircle className="h-4 w-4" />
                المتأخرات
                </TabsTrigger>
            </TabsList>
            
            <TabsContent value="tracker">
                <Card className="border-0 shadow-xl rounded-[2rem] overflow-hidden">
                    <CardHeader className="bg-primary/5 border-b">
                        <CardTitle className="text-xl">تسجيل استلام مبلغ</CardTitle>
                        <CardDescription>اختر الطالب والشهر المستحق لتسجيل السداد.</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-8">
                        <PaymentTracker gradeFilter={gradeFilter} />
                    </CardContent>
                </Card>
            </TabsContent>

            <TabsContent value="paid">
                <Card className="border-0 shadow-xl rounded-[2rem] overflow-hidden">
                    <CardHeader className="bg-emerald-50/50 border-b">
                        <CardTitle className="text-xl flex items-center gap-2 text-emerald-700">
                            <CheckCircle2 className="h-5 w-5" />
                            سجل اللي دفع
                        </CardTitle>
                        <CardDescription>الطلاب اللي سددوا رسوم الشهر المختار، وتقدر ترجع لشهور فاتت.</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <PaymentRecords mode="paid" month={recordMonth} onMonthChange={setRecordMonth} gradeFilter={gradeFilter} />
                    </CardContent>
                </Card>
            </TabsContent>

            <TabsContent value="unpaid">
                <Card className="border-0 shadow-xl rounded-[2rem] overflow-hidden">
                    <CardHeader className="bg-rose-50/50 border-b">
                        <CardTitle className="text-xl flex items-center gap-2 text-rose-700">
                            <XCircle className="h-5 w-5" />
                            سجل اللي لسه
                        </CardTitle>
                        <CardDescription>الطلاب اللي لسه مسددوش رسوم الشهر المختار، وتقدر ترجع لشهور فاتت.</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <PaymentRecords mode="unpaid" month={recordMonth} onMonthChange={setRecordMonth} gradeFilter={gradeFilter} />
                    </CardContent>
                </Card>
            </TabsContent>

            <TabsContent value="outstanding">
                <Card className="border-0 shadow-xl rounded-[2rem] overflow-hidden">
                     <CardHeader className="bg-rose-50/50 border-b">
                        <CardTitle className="text-xl flex items-center gap-2 text-rose-700">
                            <AlertCircle className="h-5 w-5" />
                            كشف المتأخرات المالية الذكي
                        </CardTitle>
                        <CardDescription>عرض الطلاب الذين لم يسددوا الرسوم ضمن الفترة المحددة فقط.</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <OutstandingPayments gradeFilter={gradeFilter} />
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
    </div>
  );
}
