'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import jsQR from 'jsqr';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { CameraOff } from 'lucide-react';
import { cn } from '@/lib/utils';

interface QRCodeScannerProps {
  onScan: (data: string) => void;
  className?: string;
}

export default function QRCodeScanner({ onScan, className }: QRCodeScannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [hasCameraPermission, setHasCameraPermission] = useState<boolean | null>(null);
  const { toast } = useToast();
  const [isScanning, setIsScanning] = useState(true);
  const lastScannedData = useRef<string | null>(null);
  const scanTimeout = useRef<NodeJS.Timeout | null>(null);
  const [isSectionVisible, setIsSectionVisible] = useState(true);
  const [isPageVisible, setIsPageVisible] = useState(true);
  const isCameraSectionActive = isSectionVisible && isPageVisible;

  const stopCamera = useCallback(() => {
    const streams = new Set<MediaStream>();
    if (streamRef.current) streams.add(streamRef.current);
    const videoStream = videoRef.current?.srcObject;
    if (videoStream instanceof MediaStream) streams.add(videoStream);
    streams.forEach((stream) => stream.getTracks().forEach((track) => track.stop()));
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
  }, []);

  // Stop as soon as the scanner section leaves the screen (tab/section
  // switch or scrolling away), and only restart when it is back in view.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsSectionVisible(entry.isIntersecting),
      { threshold: 0.1 },
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Stop when the page/tab is hidden or left; restart on return.
  useEffect(() => {
    const onVisibilityChange = () => setIsPageVisible(document.visibilityState === 'visible');
    const onPageHide = () => {
      setIsPageVisible(false);
      stopCamera();
    };
    const onPageShow = () => setIsPageVisible(document.visibilityState === 'visible');
    onVisibilityChange();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [stopCamera]);


  useEffect(() => {
    if (!isCameraSectionActive) {
      stopCamera();
      return;
    }

    let cancelled = false;
    const getCameraPermission = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        // The user may have left the section/page while permission was
        // pending: kill the late stream instead of leaving it running.
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        setHasCameraPermission(true);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (error) {
        if (cancelled) return;
        console.error('Error accessing camera:', error);
        setHasCameraPermission(false);
        toast({
          variant: 'destructive',
          title: 'الكاميرا غير متاحة',
          description: 'الرجاء السماح بالوصول إلى الكاميرا في إعدادات المتصفح.',
        });
      }
    };

    getCameraPermission();

    return () => {
      cancelled = true;
      stopCamera();
      if (scanTimeout.current) {
        clearTimeout(scanTimeout.current);
      }
    };
  }, [isCameraSectionActive, stopCamera, toast]);
  
  const handleScan = useCallback((data: string) => {
    if (data && data !== lastScannedData.current) {
      lastScannedData.current = data;
      onScan(data);
      setIsScanning(false); // Pause scanning
      
      // Resume scanning after a delay
      scanTimeout.current = setTimeout(() => {
        setIsScanning(true);
        lastScannedData.current = null;
      }, 3000); // 3-second delay
    }
  }, [onScan]);

  useEffect(() => {
    let animationFrameId: number;

    const tick = () => {
       if (!isScanning) {
        animationFrameId = requestAnimationFrame(tick);
        return;
      }
      if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
        if (canvasRef.current) {
          const canvas = canvasRef.current;
          const video = videoRef.current;
          canvas.height = video.videoHeight;
          canvas.width = video.videoWidth;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });

            if (code) {
               handleScan(code.data);
            }
          }
        }
      }
      animationFrameId = requestAnimationFrame(tick);
    };

    if (hasCameraPermission && isCameraSectionActive) {
      animationFrameId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(animationFrameId);
       if(scanTimeout.current) {
        clearTimeout(scanTimeout.current);
      }
    };
  }, [hasCameraPermission, handleScan, isCameraSectionActive, isScanning]);

  return (
    <div ref={containerRef} className={cn("relative flex flex-col items-center justify-center gap-4", className)}>
        <div className="relative w-full aspect-square max-w-[400px] overflow-hidden rounded-lg border-4 border-dashed border-primary/50">
            <video
                ref={videoRef}
                className="w-full h-full object-cover"
                playsInline
                autoPlay
                muted
            />
            <div className="absolute inset-0 bg-grid-pattern opacity-20"/>
             {!isScanning && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <p className="text-white text-xl font-bold">تم المسح!</p>
              </div>
            )}
            <div className="absolute top-4 left-4 w-12 h-12 border-t-4 border-l-4 border-primary"/>
            <div className="absolute top-4 right-4 w-12 h-12 border-t-4 border-r-4 border-primary"/>
            <div className="absolute bottom-4 left-4 w-12 h-12 border-b-4 border-l-4 border-primary"/>
            <div className="absolute bottom-4 right-4 w-12 h-12 border-b-4 border-r-4 border-primary"/>
        </div>

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {hasCameraPermission === false && (
        <Alert variant="destructive">
          <CameraOff className="h-4 w-4" />
          <AlertTitle>الوصول إلى الكاميرا مطلوب</AlertTitle>
          <AlertDescription>
            يرجى السماح بالوصول إلى الكاميرا لاستخدام هذه الميزة.
          </AlertDescription>
        </Alert>
      )}

      {hasCameraPermission === null && (
         <div className="text-center text-muted-foreground">
            <p>جاري طلب إذن الوصول إلى الكاميرا...</p>
         </div>
      )}
       <style jsx>{`
        .bg-grid-pattern {
          background-image:
            linear-gradient(rgba(var(--primary-rgb), 0.1) 1px, transparent 1px),
            linear-gradient(to right, rgba(var(--primary-rgb), 0.1) 1px, transparent 1px);
          background-size: 20px 20px;
        }
        :root {
            --primary-rgb: 211 88% 30%;
        }
      `}</style>
    </div>
  );
}
