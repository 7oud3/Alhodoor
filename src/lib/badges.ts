export type BadgeStats = {
  students: number;
  groups: number;
  present: number;
  attendanceTotal: number;
  attendanceRate: number;
  payments: number;
  exams: number;
  examAverage: number;
  accountDays: number;
  profileComplete: boolean;
  verified: boolean;
  assistantPackage: boolean;
  shortLinks: boolean;
};

export type TeacherBadge = {
  id: string;
  name: string;
  description: string;
  requirement: string;
  category: string;
  icon: string;
  gradient: string;
  points: number;
  current: number;
  target: number;
  earned: boolean;
  progress: number;
  remaining: number;
};

type BadgeDef = Omit<TeacherBadge, 'current'|'earned'|'progress'|'remaining'> & {
  value: (s: BadgeStats) => number;
};

const DEFS: BadgeDef[] = [
  { id:'first-student', name:'بداية قوية', description:'أضفت أول طالب وبدأت رحلتك على المنصة.', requirement:'إضافة طالب واحد', category:'الطلاب', icon:'sprout', gradient:'from-emerald-500 to-teal-400', points:10, target:1, value:s=>s.students },
  { id:'students-10', name:'معلم صاعد', description:'بنيت أول مجموعة حقيقية من الطلاب.', requirement:'الوصول إلى 10 طلاب', category:'الطلاب', icon:'users', gradient:'from-blue-600 to-sky-400', points:25, target:10, value:s=>s.students },
  { id:'students-50', name:'صانع الأجيال', description:'أصبحت تدير عدداً كبيراً من الطلاب بثقة.', requirement:'الوصول إلى 50 طالباً', category:'الطلاب', icon:'graduation', gradient:'from-indigo-600 to-violet-400', points:75, target:50, value:s=>s.students },
  { id:'students-100', name:'نجم المنصة', description:'تجاوزت حاجز المائة طالب على الحضور.', requirement:'الوصول إلى 100 طالب', category:'الطلاب', icon:'star', gradient:'from-amber-500 to-yellow-300', points:150, target:100, value:s=>s.students },
  { id:'first-group', name:'منظم المجموعات', description:'أنشأت أول مجموعة بمواعيدها الخاصة.', requirement:'إنشاء مجموعة واحدة', category:'التنظيم', icon:'layout', gradient:'from-cyan-600 to-sky-400', points:15, target:1, value:s=>s.groups },
  { id:'groups-5', name:'مدير الجدول', description:'تدير خمس مجموعات أو أكثر بمواعيد منظمة.', requirement:'إنشاء 5 مجموعات', category:'التنظيم', icon:'calendar', gradient:'from-violet-600 to-fuchsia-400', points:60, target:5, value:s=>s.groups },
  { id:'attendance-10', name:'أول حضور', description:'سجلت أول عشر حالات حضور لطلابك.', requirement:'تسجيل حضور 10 مرات', category:'الحضور', icon:'check', gradient:'from-emerald-600 to-lime-400', points:20, target:10, value:s=>s.present },
  { id:'attendance-100', name:'حارس الحضور', description:'مائة تسجيل حضور موثق على المنصة.', requirement:'تسجيل حضور 100 مرة', category:'الحضور', icon:'shield', gradient:'from-blue-700 to-cyan-400', points:80, target:100, value:s=>s.present },
  { id:'attendance-500', name:'أسطورة الانضباط', description:'خمسمائة تسجيل حضور — التزام استثنائي.', requirement:'تسجيل حضور 500 مرة', category:'الحضور', icon:'trophy', gradient:'from-amber-600 to-orange-400', points:200, target:500, value:s=>s.present },
  { id:'attendance-rate', name:'انضباط ذهبي', description:'نسبة حضور طلابك 90٪ أو أكثر بعد 20 سجلاً على الأقل.', requirement:'نسبة حضور 90٪ (20 سجلاً على الأقل)', category:'الحضور', icon:'target', gradient:'from-rose-500 to-orange-400', points:100, target:90, value:s=>s.attendanceTotal>=20 ? s.attendanceRate : 0 },
  { id:'payments-10', name:'محصّل منظم', description:'سجلت عشر عمليات دفع رسوم بنجاح.', requirement:'تسجيل 10 مدفوعات', category:'المالية', icon:'wallet', gradient:'from-teal-600 to-emerald-400', points:30, target:10, value:s=>s.payments },
  { id:'payments-100', name:'خبير التحصيل', description:'مائة عملية دفع موثقة ومنظمة.', requirement:'تسجيل 100 دفعة', category:'المالية', icon:'coins', gradient:'from-yellow-500 to-amber-400', points:120, target:100, value:s=>s.payments },
  { id:'exams-10', name:'مقيّم المستوى', description:'سجلت عشر نتائج امتحانات لطلابك.', requirement:'تسجيل 10 نتائج امتحان', category:'الامتحانات', icon:'file', gradient:'from-sky-600 to-blue-400', points:30, target:10, value:s=>s.exams },
  { id:'exams-50', name:'محلل النتائج', description:'خمسون نتيجة امتحان تساعدك على متابعة المستوى.', requirement:'تسجيل 50 نتيجة امتحان', category:'الامتحانات', icon:'chart', gradient:'from-purple-600 to-indigo-400', points:100, target:50, value:s=>s.exams },
  { id:'exam-average', name:'طلاب متفوقون', description:'متوسط نتائج طلابك 85٪ أو أكثر بعد 10 امتحانات.', requirement:'متوسط 85٪ (10 امتحانات على الأقل)', category:'الامتحانات', icon:'medal', gradient:'from-fuchsia-600 to-pink-400', points:120, target:85, value:s=>s.exams>=10 ? s.examAverage : 0 },
  { id:'profile-complete', name:'ملف مكتمل', description:'أكملت اسمك وصورتك ورقم هاتفك في حسابك.', requirement:'إكمال الاسم والصورة والهاتف', category:'الحساب', icon:'user', gradient:'from-slate-600 to-slate-400', points:15, target:1, value:s=>s.profileComplete?1:0 },
  { id:'verified', name:'حساب موثق', description:'حسابك موثق رسمياً على منصة الحضور.', requirement:'توثيق الحساب', category:'الحساب', icon:'badge', gradient:'from-sky-500 to-cyan-300', points:50, target:1, value:s=>s.verified?1:0 },
  { id:'assistant', name:'معلم مدعوم', description:'فعّلت باقة المساعد البشري لدعم عملك.', requirement:'تفعيل باقة المساعد', category:'الحساب', icon:'crown', gradient:'from-amber-500 to-yellow-300', points:60, target:1, value:s=>s.assistantPackage?1:0 },
  { id:'short-links', name:'روابط ذكية', description:'فعّلت روابط أولياء الأمور المختصرة.', requirement:'تفعيل باقة الروابط المختصرة', category:'الحساب', icon:'link', gradient:'from-blue-600 to-violet-400', points:40, target:1, value:s=>s.shortLinks?1:0 },
  { id:'member-30', name:'شهر على المنصة', description:'أكملت شهراً كاملاً مع منصة الحضور.', requirement:'مرور 30 يوماً على إنشاء الحساب', category:'الولاء', icon:'flame', gradient:'from-orange-600 to-red-400', points:40, target:30, value:s=>s.accountDays },
  { id:'member-180', name:'شريك نجاح', description:'ستة أشهر من الشراكة مع منصة الحضور.', requirement:'مرور 180 يوماً على إنشاء الحساب', category:'الولاء', icon:'gem', gradient:'from-cyan-500 to-blue-500', points:150, target:180, value:s=>s.accountDays },
];

export function buildBadges(stats: BadgeStats): TeacherBadge[] {
  return DEFS.map(({ value, ...def }) => {
    const current = Math.max(0, Math.floor(value(stats)));
    const earned = current >= def.target;
    return {
      ...def,
      current: Math.min(current, def.target),
      earned,
      progress: Math.min(100, Math.round((current / def.target) * 100)),
      remaining: Math.max(0, def.target - current),
    };
  });
}

export function badgeSummary(badges: TeacherBadge[]) {
  const earned = badges.filter(b => b.earned);
  const points = earned.reduce((sum, b) => sum + b.points, 0);
  const levels = [
    { name: 'مبتدئ', min: 0 },
    { name: 'نشيط', min: 50 },
    { name: 'محترف', min: 150 },
    { name: 'خبير', min: 350 },
    { name: 'أسطورة الحضور', min: 700 },
  ];
  const level = [...levels].reverse().find(l => points >= l.min) || levels[0];
  const next = levels.find(l => l.min > points) || null;
  return { earnedCount: earned.length, total: badges.length, points, level, next };
}
