"use client";

import { useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useStudents, usePayments } from "@/hooks/use-app-data";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, DollarSign, Loader2, Search, Hash, QrCode, User, CheckCircle2, X } from "lucide-react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import QRCodeScanner from "@/components/features/attendance/QRCodeScanner";
import { cn } from "@/lib/utils";
import { normalizeStudentCode } from "@/lib/student-code";

const formSchema = z.object({
  studentId: z.string().min(1, "الرجاء اختيار طالب بالاسم أو الكود أو مسح QR."),
  amount: z.coerce.number().min(1, "الرجاء إدخال المبلغ."),
  year: z.string().min(1, "الرجاء اختيار السنة."),
  month: z.string().min(1, "الرجاء اختيار الشهر."),
});

const availableYears = Array.from({ length: 6 }, (_, i) => (2025 + i).toString());
const availableMonths = Array.from({ length: 12 }, (_, i) => ({
  value: (i + 1).toString().padStart(2, '0'),
  label: format(new Date(2000, i), "MMMM", { locale: ar }),
}));

type Method = "name" | "code" | "qr";

interface PaymentTrackerProps {
  gradeFilter?: string;
}

export default function PaymentTracker({ gradeFilter }: PaymentTrackerProps) {
  const { students: allStudents, isLoading: studentsLoading } = useStudents();
  const { payments, addPayment, isLoading: paymentsLoading } = usePayments();
  const { toast } = useToast();
  const [method, setMethod] = useState<Method>("name");
  const [nameQuery, setNameQuery] = useState("");
  const [codeQuery, setCodeQuery] = useState("");

  const activeStudents = useMemo(() =>
    allStudents.filter(s => !s.isArchived && (!gradeFilter || s.grade === gradeFilter)),
  [allStudents, gradeFilter]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      studentId: "",
      amount: undefined,
      year: new Date().getFullYear().toString(),
      month: (new Date().getMonth() + 1).toString().padStart(2, '0'),
    },
  });

  const selectedId = form.watch("studentId");
  const selectedStudent = activeStudents.find(s => s.id === selectedId);
  const paymentMonth = `${form.watch("year")}-${form.watch("month")}`;
  const alreadyPaid = !!selectedId && payments.some(p => p.studentId === selectedId && p.month === paymentMonth);

  const codeOf = (s: any) => (s.customCode || s.code || s.id || "").toString();

  const findByCode = (raw: string) => {
    const code = raw.trim();
    if (!code) return undefined;
    let student = activeStudents.find(s => s.id === code || normalizeStudentCode(codeOf(s)) === normalizeStudentCode(code));
    if (!student) {
      const seq = parseInt(code, 10);
      if (!isNaN(seq) && seq > 0 && seq <= activeStudents.length && String(seq) === code) {
        student = activeStudents[seq - 1];
      }
    }
    return student;
  };

  const selectStudent = (student: any, via: string) => {
    form.setValue("studentId", student.id, { shouldValidate: true });
    toast({ title: "تم اختيار الطالب", description: `${student.name} — ${via}` });
  };

  const handleCodeSearch = () => {
    const student = findByCode(codeQuery);
    if (!student) {
      toast({ variant: "destructive", title: "الكود غير موجود", description: "تأكد من كود الطالب وحاول مرة أخرى." });
      return;
    }
    selectStudent(student, "بكود الطالب");
  };

  const handleQrScan = (data: string) => {
    const student = findByCode(data);
    if (!student) {
      toast({ variant: "destructive", title: "QR غير معروف", description: "هذا الكود لا يخص طالباً نشطاً." });
      return;
    }
    selectStudent(student, "بمسح QR");
    setMethod("name");
  };

  const nameResults = useMemo(() => {
    const q = nameQuery.trim();
    if (!q) return activeStudents.slice(0, 8);
    return activeStudents.filter(s => s.name.includes(q)).slice(0, 12);
  }, [activeStudents, nameQuery]);

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const student = activeStudents.find((s) => s.id === values.studentId);
    if (!student) return;
    const month = `${values.year}-${values.month}`;
    if (payments.some((p) => p.studentId === values.studentId && p.month === month)) {
      toast({ variant: "destructive", title: "خطأ", description: `تم تسجيل دفعة لهذا الشهر للطالب ${student.name} بالفعل.` });
      return;
    }
    addPayment({ studentId: values.studentId, amount: values.amount, month });
    const monthLabel = availableMonths.find(m => m.value === values.month)?.label;
    toast({ title: "تم تسجيل الدفعة", description: `تم تسجيل دفعة للطالب ${student.name} لشهر ${monthLabel} ${values.year}.` });
    form.reset({ studentId: "", amount: undefined, year: new Date().getFullYear().toString(), month: (new Date().getMonth() + 1).toString().padStart(2, '0') });
    setNameQuery(""); setCodeQuery("");
  };

  const isLoading = studentsLoading || paymentsLoading;
  const methods: { key: Method; label: string; icon: any }[] = [
    { key: "name", label: "البحث بالاسم", icon: Search },
    { key: "code", label: "كود الطالب", icon: Hash },
    { key: "qr", label: "مسح QR Code", icon: QrCode },
  ];

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {methods.map(({ key, label, icon: Icon }) => (
            <Button key={key} type="button" variant={method === key ? "default" : "outline"}
              onClick={() => setMethod(key)}
              className={cn("h-12 rounded-2xl font-black gap-2", method !== key && "border-primary/20")}>
              <Icon className="h-4 w-4" />{label}
            </Button>
          ))}
        </div>

        {method === "name" && (
          <div className="space-y-2">
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={nameQuery} onChange={e => setNameQuery(e.target.value)}
                placeholder="ابحث باسم الطالب..." className="pr-10 h-12 rounded-2xl" disabled={isLoading} />
            </div>
            <div className="max-h-56 overflow-y-auto rounded-2xl border divide-y">
              {nameResults.length === 0 && <p className="p-4 text-sm text-muted-foreground font-bold">لا يوجد طالب بهذا الاسم.</p>}
              {nameResults.map(student => (
                <button key={student.id} type="button" onClick={() => selectStudent(student, "بالبحث بالاسم")}
                  className={cn("w-full flex items-center gap-3 p-3 text-right hover:bg-primary/5 transition", selectedId === student.id && "bg-primary/10")}>
                  <User className="h-4 w-4 text-primary shrink-0" />
                  <span className="flex-1 font-bold">{student.name}</span>
                  <span className="text-xs text-muted-foreground font-bold">{student.grade} • {codeOf(student)}</span>
                  {selectedId === student.id && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {method === "code" && (
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Hash className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={codeQuery} onChange={e => setCodeQuery(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleCodeSearch(); } }}
                placeholder="أدخل كود الطالب..." className="pr-10 h-12 rounded-2xl" disabled={isLoading} />
            </div>
            <Button type="button" onClick={handleCodeSearch} className="h-12 rounded-2xl font-black px-6">بحث</Button>
          </div>
        )}

        {method === "qr" && (
          <div className="rounded-2xl border p-3">
            <p className="text-sm font-bold text-muted-foreground mb-3 text-center">وجّه الكاميرا لكود QR الخاص بالطالب</p>
            <QRCodeScanner onScan={handleQrScan} />
          </div>
        )}

        {selectedStudent ? (
          <div className={cn("flex items-center gap-3 rounded-2xl p-4 border", alreadyPaid ? "bg-rose-50 border-rose-200" : "bg-emerald-50 border-emerald-200")}>
            <CheckCircle2 className={cn("h-6 w-6 shrink-0", alreadyPaid ? "text-rose-600" : "text-emerald-600")} />
            <div className="flex-1">
              <p className="font-black">{selectedStudent.name}</p>
              <p className="text-xs font-bold text-muted-foreground">{selectedStudent.grade} • كود: {codeOf(selectedStudent)}{alreadyPaid ? " • مسدد هذا الشهر بالفعل" : ""}</p>
            </div>
            <Button type="button" variant="ghost" size="icon" onClick={() => form.setValue("studentId", "")}><X className="h-4 w-4" /></Button>
          </div>
        ) : (
          <p className="text-sm font-bold text-muted-foreground">اختر الطالب بالاسم أو الكود أو مسح QR لتسجيل الدفع.</p>
        )}
        {form.formState.errors.studentId && <p className="text-sm font-medium text-destructive">{form.formState.errors.studentId.message}</p>}

        <FormField control={form.control} name="amount" render={({ field }) => (
          <FormItem>
            <FormLabel>المبلغ</FormLabel>
            <FormControl>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input type="number" placeholder="0.00" className="pr-10" {...field} disabled={isLoading} />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="year" render={({ field }) => (
            <FormItem><FormLabel>السنة</FormLabel>
              <Select onValueChange={field.onChange} value={field.value} disabled={isLoading}>
                <FormControl><SelectTrigger><SelectValue placeholder="اختر سنة..." /></SelectTrigger></FormControl>
                <SelectContent>{availableYears.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
              </Select><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="month" render={({ field }) => (
            <FormItem><FormLabel>الشهر</FormLabel>
              <Select onValueChange={field.onChange} value={field.value} disabled={isLoading}>
                <FormControl><SelectTrigger><SelectValue placeholder="اختر شهراً..." /></SelectTrigger></FormControl>
                <SelectContent>{availableMonths.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
              </Select><FormMessage /></FormItem>
          )} />
        </div>
        <Button type="submit" className="w-full h-12 rounded-2xl font-black" disabled={isLoading || alreadyPaid}>
          {isLoading ? <Loader2 className="ms-2 h-4 w-4 animate-spin" /> : <CreditCard className="ms-2 h-4 w-4" />}
          {alreadyPaid ? "مسدد هذا الشهر" : "تسجيل الدفعة"}
        </Button>
      </form>
    </Form>
  );
}
