export type StudentIdType = 'numbers' | 'symbols';
export const normalizeStudentCode = (v: string) => (v || '').trim()
  .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/\s+/g, '').toUpperCase();
export const isValidStudentCode = (v: string, type: StudentIdType) => {
  const c = normalizeStudentCode(v);
  return type === 'numbers' ? /^[0-9]{1,12}$/.test(c) : /^[A-Z0-9][A-Z0-9\-_]{1,15}$/.test(c);
};
export const nextStudentCode = (existing: string[], type: StudentIdType) => {
  const used = new Set(existing.map(normalizeStudentCode));
  if (type === 'numbers') { let n = 1; while (used.has(String(n))) n++; return String(n); }
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) { let c = ''; for (let i = 0; i < 6; i++) c += chars[Math.floor(Math.random() * chars.length)]; if (!used.has(c)) return c; }
};
