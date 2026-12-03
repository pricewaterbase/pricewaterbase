import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { Toaster as SonnerToaster, toast as sonner } from 'sonner'

export type ToastKind = 'info' | 'success' | 'error'

const ICONS: Record<ToastKind, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  error: AlertCircle,
}

const ICON_COLOR: Record<ToastKind, string> = {
  info: 'text-[var(--brand)]',
  success: 'text-[var(--ok)]',
  error: 'text-[var(--danger)]',
}

/**
 * Floating PWB toast notification using sharp architectural panel and crisp semantic icon accents.
 */
function Toast({ id, kind, msg }: { id: string | number; kind: ToastKind; msg: string }) {
  const Icon = ICONS[kind]
  return (
    <div className="oai-panel group pointer-events-auto relative flex w-[360px] items-start gap-2.5 py-3 pl-4 pr-9">
      <Icon size={16} strokeWidth={1.85} className={`mt-0.5 shrink-0 ${ICON_COLOR[kind]}`} />
      <p className="min-w-0 flex-1 break-words text-[13.5px] leading-[1.45] font-normal text-[var(--color-obsidian)]">{msg}</p>
      <button
        onClick={() => sonner.dismiss(id)}
        aria-label="Dismiss"
        className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full text-[var(--color-graphite)] hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)] focus-visible:outline-none"
      >
        <X size={14} strokeWidth={1.75} />
      </button>
    </div>
  )
}

export function toast(msg: string, kind: ToastKind = 'info') {
  return sonner.custom((id) => <Toast id={id} kind={kind} msg={msg} />, {
    duration: kind === 'error' ? 6000 : 3500,
  })
}
toast.error = (msg: string) => toast(msg, 'error')
toast.success = (msg: string) => toast(msg, 'success')

export function Toaster() {
  return <SonnerToaster position="bottom-right" gap={8} offset={16} />
}
