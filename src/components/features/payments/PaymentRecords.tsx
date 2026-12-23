"use client";

import { useMemo, useState } from "react";
import { useStudents, usePayments } from "@/hooks/use-app-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format, parse, addMonths } from "date-fns";
import { ar } from "date-fns/locale";
import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Loader2, MessageSquare, Search, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export const currentMonthKey = () => format(new Date(), "yyyy-MM");

const monthLabel = (key: string) => {
  try {
    return format(parse(key, "yyyy-MM", new Date()), "MMMM yyyy", { locale: ar });
  } catch {
    return key;
  }
};

/** الشهر الحالي والشهور اللي فاتت (٣ سنين ورا) */
const monthOptions = () => {
  const now = new Date();
  return Array.from({ length: 37 }, (_, i) => {
    const d = addMonths(now, -i);
    const key = format(d, "yyyy-MM");
    return { key, label: i === 0 ? `${monthLabel(key)} (الحالي)` : monthLabel(key) };
  });
};

interface PaymentRecordsProps {
  mode: "paid" | "unpaid";
  month: string;
  onMonthChange: (month: string) => void;
  gradeFilter?: string;
}

export default function PaymentRecords({ mode, month, onMonthChange, gradeFilter }: PaymentRecordsProps) {
  const { students: allStudents, isLoading: studentsLoading } = useStudents();
  const { payments, isLoading: paymentsLoading } = usePayments();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const options = useMemo(monthOptions, []);
  const isCurrent = month >= currentMonthKey();

  const activeStudents = useMemo(
    () => allStudents.filter((s) => !s.isArchived && (!gradeFilter || s.grade === gradeFilter)),
    [allStudents, gradeFilter]
  );

  const monthPayments = useMemo(() => {
    const map = new Map<string, (typeof payments)[number]>();
    payments.filter((p) => p.month === month).forEach((p) => map.set(p.studentId, p));
    return map;
  }, [payments, month]);

  const paidStudents = useMemo(
    () => activeStudents.filter((s) => monthPayments.has(s.id)),
    [activeStudents, monthPayments]
  );
  const unpaidStudents = useMemo(
    () => activeStudents.filter((s) => !monthPayments.has(s.id)),
    [activeStudents, monthPayments]
  );
  const totalPaid = useMemo(
    () => paidStudents.reduce((sum, s) => sum + (Number(monthPayments.get(s.id)?.amount) || 0), 0),
    [paidStudents, monthPayments]
  );

  const rows = (mode === "paid" ? paidStudents : unpaidStudents).filter((s) => {
    const q = query.trim();
    if (!q) return true;
    return s.name.includes(q) || (s.customCode || "").includes(q);
  });

  const shiftMonth = (delta: number) => {
    const next = format(addMonths(parse(month, "yyyy-MM", new Date()), delta), "yyyy-MM");
    if (next <= currentMonthKey()) onMonthChange(next);
  };

  const remind = (student: (typeof activeStudents)[number]) => {
    if (!student.parentPhone) {
      toast({ variant: "destructive", title: "خطأ", description: "لا يوجد رقم هاتف مسجل لولي أمر الطالب." });
      return;
    }
    const message = encodeURIComponent(
      `تذكير مالي من الأستاذ لولي أمر الطالب/ة ${student.name}:\nنحيطكم علماً بأن رسوم شهر ${monthLabel(month)} لم تسدد بعد.\nيرجى التكرم بالسداد في أقرب وقت. نشكر تعاونكم.`
    );
    const phone = student.parentPhone.replace(/\D/g, "");
    window.open(`https://wa.me/${phone.startsWith("20") ? phone : "20" + phone}?text=${message}`, "_blank");
  };

  if (studentsLoading || paymentsLoading) {
    return (
      <div className="flex justify-center items-center h-48">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const paid = mode === "paid";

  return (
    <div className="space-y-4">
      {/* اختيار الشهر: الحالي أو أي شهر فات */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 font-black">
          <CalendarDays className="h-5 w-5 text-primary" />
          شهر السجل
        </div>
        <Button type="button" variant="outline" size="icon" className="rounded-xl" onClick={() => shiftMonth(-1)} title="الشهر اللي قبله">
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Select value={month} onValueChange={onMonthChange}>
          <SelectTrigger className="w-52 rounded-xl font-bold">
            <SelectValue placeholder="اختر الشهر" />
          </SelectTrigger>
          <SelectContent>
            {options.map((o) => (
              <SelectItem key={o.key} value={o.key}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" size="icon" className="rounded-xl" onClick={() => shiftMonth(1)} disabled={isCurrent} title="الشهر اللي بعده">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        {!isCurrent && (
          <Button type="button" variant="ghost" className="rounded-xl font-bold" onClick={() => onMonthChange(currentMonthKey())}>
            ارجع للشهر الحالي
          </Button>
        )}
        <div className="relative ms-auto w-full sm:w-64">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ابحث بالاسم أو الكود..." className="pr-10 h-11 rounded-2xl" />
        </div>
      </div>

      {/* ملخص الشهر */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-4 text-center">
          <p className="text-2xl font-black text-emerald-700">{paidStudents.length}</p>
          <p className="text-xs font-bold text-emerald-600">دفعوا في {monthLabel(month)}</p>
        </div>
        <div className="rounded-2xl bg-rose-50 border border-rose-100 p-4 text-center">
          <p className="text-2xl font-black text-rose-700">{unpaidStudents.length}</p>
          <p className="text-xs font-bold text-rose-600">لسه مدفعوش</p>
        </div>
        <div className="rounded-2xl bg-primary/5 border border-primary/10 p-4 text-center">
          <p className="text-2xl font-black text-primary">{totalPaid.toLocaleString("ar-EG")} ج.م</p>
          <p className="text-xs font-bold text-muted-foreground">إجمالي المحصّل</p>
        </div>
      </div>

      {rows.length > 0 ? (
        <div className="overflow-x-auto rounded-2xl border border-primary/10">
          <Table>
            <TableHeader className="bg-primary/5">
              <TableRow>
                <TableHead className="text-right px-6 py-4 font-black">اسم الطالب</TableHead>
                <TableHead className="text-right font-black">الكود</TableHead>
                {!gradeFilter && <TableHead className="text-right font-black">الصف</TableHead>}
                {paid ? (
                  <>
                    <TableHead className="text-right font-black">المبلغ</TableHead>
                    <TableHead className="text-right font-black">تاريخ الدفع</TableHead>
                  </>
                ) : (
                  <TableHead className="text-center font-black">إجراء</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((student) => {
                const payment = monthPayments.get(student.id);
                return (
                  <TableRow key={student.id} className="hover:bg-primary/5 transition-colors">
                    <TableCell className="font-bold px-6 py-4">
                      <span className="flex items-center gap-2">
                        {paid ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" /> : <XCircle className="h-4 w-4 text-rose-500 shrink-0" />}
                        {student.name}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs font-bold">{student.customCode || "—"}</TableCell>
                    {!gradeFilter && <TableCell className="text-muted-foreground text-xs">{student.grade}</TableCell>}
                    {paid ? (
                      <>
                        <TableCell>
                          <Badge className="bg-emerald-500 hover:bg-emerald-600 rounded-lg border-0">
                            {(Number(payment?.amount) || 0).toLocaleString("ar-EG")} ج.م
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs font-bold">{payment?.date || "—"}</TableCell>
                      </>
                    ) : (
                      <TableCell className="text-center">
                        <Button size="sm" variant="outline" onClick={() => remind(student)} className="rounded-xl gap-2 border-emerald-500/20 text-emerald-600 hover:bg-emerald-50 h-9">
                          <MessageSquare className="h-4 w-4" />
                          تذكير
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className={`text-center py-16 rounded-[2.5rem] border-2 border-dashed ${paid ? "bg-emerald-50/50 border-emerald-100" : "bg-rose-50/50 border-rose-100"}`}>
          <p className={`font-black ${paid ? "text-emerald-700" : "text-rose-700"}`}>
            {query
              ? "لا يوجد طالب مطابق للبحث في هذا السجل."
              : paid
                ? `مفيش حد دفع لشهر ${monthLabel(month)} لسه.`
                : `كل الطلاب دفعوا شهر ${monthLabel(month)}.`}
          </p>
        </div>
      )}
    </div>
  );
}
