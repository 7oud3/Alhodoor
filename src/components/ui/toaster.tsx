"use client"

import { AlertTriangle, BellRing, CheckCircle2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

const SUCCESS_WORDS = ["نجاح", "تم ", "تمت", "مبروك", "اتحفظ", "اتسجل", "اتفعّل", "اتفعل", "✅"]

function toastKind(variant: unknown, title: unknown) {
  if (variant === "destructive") return "error" as const
  if (variant === "success") return "success" as const
  const text = typeof title === "string" ? title : ""
  return SUCCESS_WORDS.some((word) => text.includes(word))
    ? ("success" as const)
    : ("info" as const)
}

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider duration={5000} swipeDirection="left">
      {toasts.map(function ({ id, title, description, action, variant, ...props }) {
        const kind = toastKind(variant, title)
        const Icon = kind === "success" ? CheckCircle2 : kind === "error" ? AlertTriangle : BellRing
        const iconClass =
          kind === "success"
            ? "bg-emerald-500/15 text-emerald-600 ring-emerald-500/25 dark:text-emerald-300"
            : kind === "error"
              ? "bg-red-500/15 text-red-600 ring-red-500/25 dark:text-red-300"
              : "bg-blue-500/15 text-blue-600 ring-blue-500/25 dark:text-blue-300"
        const barClass =
          kind === "success"
            ? "from-emerald-500 to-teal-400"
            : kind === "error"
              ? "from-red-500 to-rose-400"
              : "from-blue-500 to-cyan-400"
        return (
          <Toast
            key={id}
            variant={kind === "success" ? "success" : variant}
            {...props}
          >
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${iconClass}`}
            >
              <Icon className="h-5 w-5" strokeWidth={2.4} />
            </span>
            <div className="grid min-w-0 flex-1 gap-0.5 pt-0.5">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
              {action}
            </div>
            <ToastClose />
            <span
              aria-hidden="true"
              className={`alhodoor-toast-progress absolute bottom-0 start-0 h-1 bg-gradient-to-l ${barClass}`}
            />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
