'use client';

import { useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { Camera, Loader2, UploadCloud } from 'lucide-react';

import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { uploadImage, deleteImage, workerErrorMessage } from '@/lib/worker';

/**
 * رفع الصورة الشخصية عبر Alhodoor Worker وحفظ رابطها في users/{uid}.photoURL
 * (وتحديث صورة حساب Firebase Auth أيضاً حتى تظهر في كل مكان).
 */
export default function ProfilePhotoUpload() {
  const { user, isUserLoading, reloadUser } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const userRef = useMemoFirebase(
    () => (user ? doc(firestore, 'users', user.uid) : null),
    [user, firestore],
  );
  const { data: userProfile } = useDoc<any>(userRef);

  const [isUploading, setIsUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentPhoto = previewUrl || userProfile?.photoURL || user?.photoURL || '';

  // تحرير رابط المعاينة المؤقت عند تغييره أو مغادرة الصفحة.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file || !user) return;

    const oldPhoto = userProfile?.photoURL || user.photoURL || '';
    setPreviewUrl(URL.createObjectURL(file));
    setIsUploading(true);
    try {
      const url = await uploadImage({ file, uid: user.uid });

      await setDoc(
        doc(firestore, 'users', user.uid),
        { photoURL: url, updatedAt: serverTimestamp() },
        { merge: true },
      );

      try {
        await updateProfile(user, { photoURL: url });
        await reloadUser();
      } catch {
        // الصورة محفوظة في Firestore بالفعل؛ فشل تحديث Auth لا يلغي الرفع.
      }

      // الحفظ تلقائي، والقديمة تتمسح من السيرفر بعد حفظ الجديدة.
      if (oldPhoto && oldPhoto !== url) deleteImage(oldPhoto);
      setPreviewUrl('');
      toast({
        title: 'تم تحديث صورتك الشخصية',
        description: 'ستظهر الصورة الجديدة في حسابك وصفحات طلابك.',
      });
    } catch (error) {
      setPreviewUrl('');
      toast({
        variant: 'destructive',
        title: 'تعذّر رفع الصورة',
        description: workerErrorMessage(error, 'فشل رفع الصورة. حاول مرة أخرى.'),
      });
    } finally {
      setIsUploading(false);
    }
  };

  if (isUserLoading || !user) return null;

  return (
    <Card className="border-0 shadow-xl rounded-[2rem] overflow-hidden bg-white dark:bg-slate-900 max-w-4xl mx-auto w-full">
      <CardContent className="p-6 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative shrink-0">
          <Avatar className="h-24 w-24 border-4 border-white dark:border-slate-800 shadow-xl">
            <AvatarImage src={currentPhoto} alt={user.displayName || ''} className="object-cover" />
            <AvatarFallback className="text-3xl bg-primary/10 text-primary font-bold">
              {user.displayName?.substring(0, 2).toUpperCase() || 'U'}
            </AvatarFallback>
          </Avatar>
          <span className="absolute bottom-0 left-0 bg-primary text-white rounded-full p-1.5 shadow-lg border-2 border-white dark:border-slate-900">
            <Camera className="h-4 w-4" />
          </span>
        </div>

        <div className="flex-1 text-center sm:text-right space-y-1">
          <h2 className="text-lg font-black">الصورة الشخصية</h2>
          <p className="text-sm font-bold text-slate-400 leading-relaxed">
            ارفع صورة واضحة بصيغة JPG أو PNG أو WebP، بحد أقصى 5 ميجابايت. تُحفظ الصورة فوراً في حسابك.
          </p>
        </div>

        <input
          type="file"
          accept="image/*"
          className="hidden"
          ref={fileInputRef}
          onChange={handleFileChange}
        />
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="h-12 rounded-xl border-dashed gap-2 font-black px-6 shrink-0"
        >
          {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
          {isUploading ? 'جاري الرفع…' : currentPhoto ? 'تغيير الصورة' : 'رفع صورة'}
        </Button>
      </CardContent>
    </Card>
  );
}
