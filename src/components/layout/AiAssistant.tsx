'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bot,
  CalendarRange,
  Check,
  Copy,
  FileQuestion,
  Loader2,
  MessageSquareText,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  UserSearch,
  type LucideIcon,
} from 'lucide-react';

import { useUser } from '@/firebase';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { aiChat, workerErrorMessage, AI_FEATURES, AI_FEATURE_LIST, type AiFeature } from '@/lib/worker';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  feature?: AiFeature;
}

const FEATURE_ICONS: Record<AiFeature, LucideIcon> = {
  student_analysis: UserSearch,
  parent_message: MessageSquareText,
  monthly_summary: CalendarRange,
  exam_questions: FileQuestion,
  general: Sparkles,
};

const FEATURE_EXAMPLES: Record<AiFeature, string> = {
  student_analysis:
    'طالب في الصف الأول الثانوي، حضر 18 من 24 حصة هذا الشهر، ودرجاته في آخر 3 امتحانات: 78% ثم 70% ثم 64%.',
  parent_message: 'إبلاغ ولي أمر الطالب أحمد محمد بغيابه 3 حصص متتالية دون عذر، وطلب التواصل معنا.',
  monthly_summary:
    '24 حصة هذا الشهر، متوسط الحضور 88%، تم تحصيل 92% من المصروفات، و3 طلاب لم يسددوا بعد.',
  exam_questions: '10 أسئلة اختيار من متعدد في رياضيات الصف الثاني الثانوي عن النهايات والاتصال، بمستوى متوسط.',
  general: 'كيف أتابع الطلاب المتأخرين في دفع المصروفات هذا الشهر؟',
};


/** تنسيق رد الـAI بشكل نضيف من غير رموز markdown ظاهرة. */
function renderInline(text: string, keyPrefix: string) {
  const clean = text.replace(/`([^`]*)`/g, '$1').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  return clean.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={`${keyPrefix}-${i}`} className="font-black">{part.slice(2, -2).replace(/\*/g, '')}</strong>
    ) : (
      <span key={`${keyPrefix}-${i}`}>{part.replace(/\*/g, '')}</span>
    ),
  );
}

function FormattedMessage({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return null;
        if (/^#{1,6}\s/.test(line)) {
          return <p key={i} className="pt-1 text-base font-black">{renderInline(line.replace(/^#{1,6}\s*/, ''), `h${i}`)}</p>;
        }
        if (/^[-•]\s/.test(line) || /^\d+[.)]\s/.test(line)) {
          return (
            <p key={i} className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60" />
              <span>{renderInline(line.replace(/^[-•]\s*/, '').replace(/^\d+[.)]\s*/, ''), `l${i}`)}</span>
            </p>
          );
        }
        return <p key={i}>{renderInline(line.replace(/^>+\s*/, ''), `p${i}`)}</p>;
      })}
    </div>
  );
}

export default function AiAssistant() {
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [feature, setFeature] = useState<AiFeature>('general');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, isLoading, isOpen]);

  const activeFeature = AI_FEATURES[feature];

  const handleSendMessage = async () => {
    const prompt = input.trim();
    if (!prompt || isLoading) return;
    if (!user) {
      toast({
        variant: 'destructive',
        title: 'سجّل الدخول أولاً',
        description: 'المساعد الذكي متاح بعد تسجيل الدخول إلى حسابك.',
      });
      return;
    }

    setMessages((prev) => [...prev, { role: 'user', content: prompt, feature }]);
    setInput('');
    setIsLoading(true);

    try {
      const reply = await aiChat({ uid: user.uid, prompt, feature });
      setMessages((prev) => [...prev, { role: 'assistant', content: reply, feature }]);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'تعذّر الحصول على رد',
        description: workerErrorMessage(error, 'لم يتمكن المساعد الذكي من الرد. يرجى المحاولة مرة أخرى.'),
      });
      // إعادة النص إلى خانة الإدخال حتى لا يضيع مجهود المستخدم.
      setInput(prompt);
    } finally {
      setIsLoading(false);
    }
  };

  const copyMessage = async (content: string, index: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      toast({ variant: 'destructive', title: 'تعذّر نسخ الرد' });
    }
  };

  return (
    <>
      <Button
        onClick={() => setIsOpen(true)}
        variant="outline"
        className="rounded-full h-12 w-12 border-primary/20 text-primary hover:bg-primary hover:text-white transition-all duration-300 p-0 shadow-sm"
        aria-label="مساعد الذكاء الاصطناعي"
      >
        <Bot className="h-6 w-6" />
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-lg flex flex-col h-[82vh] max-h-[760px] rounded-[2.5rem] border-0 shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-4 bg-primary text-white space-y-1 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-xl">
                  <Bot className="h-6 w-6" />
                </div>
                <div className="text-right">
                  <DialogTitle className="text-xl font-black">المساعد الذكي</DialogTitle>
                  <DialogDescription className="text-white/70 text-xs font-bold">
                    اختر الميزة واكتب طلبك، وسأساعدك في إدارة شؤون طلابك.
                  </DialogDescription>
                </div>
              </div>
              {messages.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMessages([])}
                  className="rounded-xl text-white/80 hover:bg-white/20 hover:text-white shrink-0"
                  aria-label="مسح المحادثة"
                >
                  <Trash2 className="h-5 w-5" />
                </Button>
              )}
            </div>
          </DialogHeader>

          {/* اختيار الميزة */}
          <div className="px-4 pt-4 pb-3 bg-white dark:bg-slate-900 border-b shrink-0">
            <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {AI_FEATURE_LIST.map((item) => {
                const Icon = FEATURE_ICONS[item.id];
                const isActive = feature === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFeature(item.id)}
                    className={cn(
                      'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-black whitespace-nowrap transition-all border-2',
                      isActive
                        ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-transparent hover:border-primary/30 hover:text-primary',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.name}
                  </button>
                );
              })}
            </div>
            <p className="text-xs font-bold text-slate-400 mt-2">{activeFeature.description}</p>
          </div>

          {/* المحادثة */}
          <div ref={scrollRef} className="flex-grow bg-slate-50 dark:bg-slate-950/40 p-4 overflow-y-auto space-y-4">
            {!user && !isUserLoading ? (
              <div className="h-full flex flex-col items-center justify-center text-center gap-4 px-8">
                <div className="w-20 h-20 bg-amber-50 dark:bg-amber-500/10 rounded-[2rem] flex items-center justify-center">
                  <ShieldCheck className="h-10 w-10 text-amber-500" />
                </div>
                <p className="text-sm font-bold text-slate-500">
                  سجّل الدخول إلى حسابك لتتمكن من استخدام المساعد الذكي.
                </p>
                <Button
                  onClick={() => {
                    setIsOpen(false);
                    router.push('/login');
                  }}
                  className="rounded-xl h-11 px-8 font-black"
                >
                  تسجيل الدخول
                </Button>
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center gap-4 px-6">
                <div className="w-20 h-20 bg-primary/10 rounded-[2rem] flex items-center justify-center">
                  <Sparkles className="h-10 w-10 text-primary animate-pulse" />
                </div>
                <p className="text-sm font-bold text-slate-400 leading-relaxed">
                  مرحباً بك! جرّب ميزة «{activeFeature.name}» — اكتب التفاصيل وسأجهّز لك الرد فوراً.
                </p>
                <button
                  type="button"
                  onClick={() => setInput(FEATURE_EXAMPLES[feature])}
                  className="text-xs font-bold text-primary bg-primary/5 hover:bg-primary/10 border border-dashed border-primary/20 rounded-2xl px-4 py-3 leading-relaxed transition-colors"
                >
                  مثال جاهز: {FEATURE_EXAMPLES[feature]}
                </button>
              </div>
            ) : (
              messages.map((message, index) => (
                <div
                  key={index}
                  className={cn('flex items-start gap-2', message.role === 'user' ? 'justify-end' : 'justify-start')}
                >
                  {message.role === 'assistant' && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-primary text-white flex items-center justify-center shadow-md">
                      <Bot size={16} />
                    </div>
                  )}
                  <div className="max-w-[85%] space-y-1">
                    {message.feature && (
                      <p
                        className={cn(
                          'text-[10px] font-black text-slate-400',
                          message.role === 'user' ? 'text-left' : 'text-right',
                        )}
                      >
                        {AI_FEATURES[message.feature].name}
                      </p>
                    )}
                    <div
                      className={cn(
                        'rounded-2xl p-3 text-sm font-bold shadow-sm',
                        message.role === 'user'
                          ? 'bg-primary text-white rounded-tr-none'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-100 dark:border-slate-800 rounded-tl-none',
                      )}
                    >
                      {message.role === 'assistant' ? <FormattedMessage content={message.content} /> : <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>}
                    </div>
                    {message.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => copyMessage(message.content, index)}
                        className="inline-flex items-center gap-1 text-[11px] font-black text-slate-400 hover:text-primary transition-colors"
                      >
                        {copiedIndex === index ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedIndex === index ? 'تم النسخ' : 'نسخ الرد'}
                      </button>
                    )}
                  </div>
                  {message.role === 'user' && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center">
                      <User size={16} />
                    </div>
                  )}
                </div>
              ))
            )}
            {isLoading && (
              <div className="flex items-start gap-2 justify-start">
                <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-primary text-white flex items-center justify-center animate-bounce">
                  <Bot size={16} />
                </div>
                <div className="rounded-2xl p-4 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-xs font-bold text-slate-400">جاري تجهيز الرد…</span>
                </div>
              </div>
            )}
          </div>

          {/* الإدخال */}
          <div className="p-4 bg-white dark:bg-slate-900 border-t shrink-0">
            <div className="flex w-full items-end gap-2">
              <Textarea
                placeholder={activeFeature.placeholder}
                className="flex-1 min-h-12 max-h-32 rounded-xl bg-slate-50 dark:bg-slate-800 border-0 focus-visible:ring-primary font-bold text-right resize-none"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
                disabled={isLoading || !user}
                rows={2}
              />
              <Button
                onClick={() => void handleSendMessage()}
                disabled={isLoading || !input.trim() || !user}
                className="h-12 w-12 rounded-xl shadow-lg shadow-primary/20 shrink-0"
                aria-label="إرسال"
              >
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              </Button>
            </div>
            <p className="text-[11px] font-bold text-slate-400 mt-2 text-center">
              Enter للإرسال — Shift + Enter لسطر جديد. راجع الرد قبل إرساله لولي الأمر.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
