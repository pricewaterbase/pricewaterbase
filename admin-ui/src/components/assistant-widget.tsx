import { Maximize2, X } from 'lucide-react'
import { AssistantPage } from '../pages/assistant'
import { AssistantKnotIcon } from '../pages/assistant/sider'
import { Button } from './ui'

export function AssistantWidget({
  open,
  onClose,
  onExpand,
}: {
  open: boolean
  onClose: () => void
  onExpand: () => void
}) {
  if (!open) return null

  return (
    <section
      aria-label="AI Assistant widget"
      className="fixed bottom-4 right-4 z-50 flex h-[min(660px,calc(100dvh-5.5rem))] w-[min(440px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[2rem] border border-[var(--color-hairline)] bg-[var(--color-paper)] text-[var(--color-obsidian)] shadow-[var(--oai-shadow-panel-lg)] max-sm:inset-x-2 max-sm:bottom-2 max-sm:h-[82dvh] max-sm:w-auto max-sm:rounded-[1.5rem]"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 px-4">
        <div className="flex min-w-0 items-center gap-2">
          <AssistantKnotIcon size={17} className="shrink-0 text-[var(--brand)]" />
          <span className="truncate text-[14px] font-medium text-[var(--color-obsidian)]">
            Assistant
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="iconXs"
            title="Open full screen"
            aria-label="Open full screen"
            onClick={onExpand}
          >
            <Maximize2 size={14} strokeWidth={1.75} />
          </Button>
          <Button
            variant="ghost"
            size="iconXs"
            title="Close widget"
            aria-label="Close widget"
            onClick={onClose}
          >
            <X size={15} strokeWidth={1.75} />
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <AssistantPage widget />
      </div>
    </section>
  )
}
