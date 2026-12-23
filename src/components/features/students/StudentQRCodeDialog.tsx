"use client";

import { useRef } from "react";
import { Student } from "@/lib/definitions";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Copy, Printer } from 'lucide-react';
import QRCode from "react-qr-code";

interface StudentQRCodeDialogProps {
  student: Student;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function StudentQRCodeDialog({ student, open, onOpenChange }: StudentQRCodeDialogProps) {
  const { toast } = useToast();
  const qrContainerRef = useRef<HTMLDivElement>(null);

  if (!student) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(student.customCode || student.id);
    toast({
      title: "تم النسخ",
      description: "تم نسخ كود الطالب بنجاح.",
    });
  };

  const handlePrint = () => {
    const svgElement = qrContainerRef.current?.querySelector('svg');
    if (!svgElement) {
      toast({ variant: "destructive", title: "خطأ", description: "لم يتم العثور على الكود للطباعة." });
      return;
    }

    const qrSvg = svgElement.outerHTML;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html dir="rtl">
        <head>
          <title>كود الطالب - ${student.name}</title>
          <style>
            body { 
              font-family: system-ui, -apple-system, sans-serif; 
              display: flex; 
              flex-direction: column; 
              align-items: center; 
              justify-content: center; 
              margin: 0;
              padding: 20px;
              background-color: white;
            }
            .ticket {
              border: 3px dashed #0A4A8C;
              padding: 40px;
              border-radius: 30px;
              text-align: center;
              width: 350px;
              background: white;
            }
            .header h1 { font-size: 24px; margin: 0; color: #0A4A8C; }
            .header .grade { font-size: 16px; color: #666; margin-top: 10px; font-weight: bold; }
            .qr-wrapper { 
              margin: 30px auto;
              padding: 15px;
              border: 1px solid #eee;
              display: inline-block;
              border-radius: 20px;
            }
            .qr-wrapper svg { width: 200px; height: 200px; display: block; }
            .code-text { 
              font-family: monospace; 
              font-size: 22px; 
              font-weight: bold; 
              letter-spacing: 5px; 
              color: #0A4A8C;
              background: #f0f7ff;
              padding: 15px;
              border-radius: 12px;
              margin-top: 10px;
            }
            .footer { margin-top: 40px; font-size: 11px; color: #999; }
            @media print {
              body { padding: 0; }
              .ticket { border-color: #000; }
            }
          </style>
        </head>
        <body>
          <div class="ticket">
            <div class="header">
              <h1>${student.name}</h1>
              <div class="grade">${student.grade}</div>
            </div>
            <div class="qr-wrapper">
              ${qrSvg}
            </div>
            <div>
              <div style="font-size: 10px; color: #999; margin-bottom: 5px;">كود الطالب الرقمي</div>
              <div class="code-text">${student.customCode || student.id}</div>
            </div>
            <div class="footer">تطبيق الحضور - TECH TEAM</div>
          </div>
          <script>
            window.onload = () => {
              setTimeout(() => {
                window.print();
                window.close();
              }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px] rounded-[2.5rem] border-0 shadow-2xl">
        <DialogHeader className="text-right">
          <DialogTitle className="text-xl font-black">كود الطالب: {student.name}</DialogTitle>
          <DialogDescription className="font-bold">
            استخدم هذا الكود لتسجيل الحضور. يمكنك طباعته أو حفظه على الهاتف.
          </DialogDescription>
        </DialogHeader>
        <div className="py-6 flex flex-col items-center gap-6">
          <div ref={qrContainerRef} className="p-6 bg-white rounded-[2rem] shadow-inner border-2 border-slate-50 flex items-center justify-center">
             <QRCode 
               value={student.customCode || student.id} 
               size={200} 
               bgColor={"#ffffff"} 
               fgColor={"#0A4A8C"} 
               level={"L"} 
             />
          </div>
          
          <div className="w-full space-y-4">
            <div className="p-4 bg-slate-50 rounded-2xl w-full text-center">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">المعرف الرقمي</p>
                <code className="text-2xl font-black text-primary tracking-[0.3em] break-all">
                    {student.customCode || student.id}
                </code>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <Button onClick={handlePrint} variant="outline" className="h-14 rounded-2xl font-black gap-2 border-primary/20 hover:bg-primary/5 text-primary">
                    <Printer className="h-5 w-5" />
                    طباعة الكود
                </Button>
                <Button onClick={handleCopy} className="h-14 rounded-2xl font-black gap-2 shadow-lg shadow-primary/20">
                    <Copy className="h-5 w-5" />
                    نسخ الكود
                </Button>
            </div>
          </div>
          
          <p className="text-[10px] text-muted-foreground font-bold italic opacity-60 text-center">
            * ملاحظة: يفضل الطباعة على ورق مقوى لضمان سهولة المسح بالكاميرا.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
