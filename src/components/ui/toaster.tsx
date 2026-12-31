import * as React from "react"

import { useToast } from "@/hooks/use-toast"
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast"

export function Toaster() {
  const { toasts } = useToast()
  const viewportRef = React.useRef<HTMLOListElement>(null)
  const isOpen = toasts.some((toast) => toast.open)

  // Radix pauses the closing timer while a toast is hovered or focused, but stops
  // listening for the end of that once the last toast is gone. After the X or a
  // swipe the pause then stuck, and the next toast never closed by itself.
  // "focusout" is what Radix resumes on; the closing toast is still there to hear it.
  React.useEffect(() => {
    if (isOpen) return
    viewportRef.current?.dispatchEvent(
      new FocusEvent("focusout", { bubbles: true })
    )
  }, [isOpen])

  return (
    // A wide window has only ~45px above the toast, less than the default swipe of 50px.
    <ToastProvider swipeDirection="up" swipeThreshold={24}>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        return (
          <Toast key={id} {...props}>
            <div className="grid gap-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && (
                <ToastDescription>{description}</ToastDescription>
              )}
            </div>
            {action}
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport ref={viewportRef} />
    </ToastProvider>
  )
}
