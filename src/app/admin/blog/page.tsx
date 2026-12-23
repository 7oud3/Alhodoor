'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAdmin } from '@/hooks/use-admin';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowRight, ExternalLink, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { fetchBlogPosts } from '@/lib/blog';

export default function AdminBlogPage() {
  const { isAdmin, isLoading } = useAdmin();
  const router = useRouter();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { if (!isLoading && !isAdmin) router.push('/'); }, [isAdmin, isLoading, router]);
  useEffect(() => { fetchBlogPosts(50).then(setPosts).catch(() => {}).finally(() => setLoading(false)); }, []);
  if (isLoading || loading) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin" /></div>;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pb-20">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" className="rounded-xl" onClick={() => router.push('/admin')}><ArrowRight className="h-4 w-4" /></Button>
        <h1 className="flex-1 text-2xl font-black">المدونة ({posts.length})</h1>
        <Button asChild className="rounded-xl font-black"><Link href="/blog">عرض المدونة <ExternalLink className="h-4 w-4" /></Link></Button>
      </div>
      <p className="font-bold text-muted-foreground">المقالات بتتسحب تلقائياً وتظهر جوه المنصة، ودي قائمتها الحالية.</p>
      {posts.length === 0 ? (
        <Card className="rounded-3xl border-0 bg-white p-10 text-center font-bold text-muted-foreground shadow-sm">مفيش مقالات منشورة لسه.</Card>
      ) : posts.map((p, i) => (
        <Card key={i} className="rounded-3xl border-0 bg-white shadow-sm">
          <CardContent className="flex flex-wrap items-center gap-4 p-5">
            <div className="min-w-0 flex-1">
              <h4 className="font-black">{p.title}</h4>
              {p.published && <p className="text-xs font-bold text-muted-foreground">{new Date(p.published).toLocaleDateString('ar-EG')}</p>}
            </div>
            <Button asChild variant="outline" className="rounded-xl font-black"><Link href={`/blog/${p.slug}`}>فتح المقال</Link></Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
