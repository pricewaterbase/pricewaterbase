import clsx from 'clsx'
import { Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { ConfirmDialog, Dialog } from '../../components/ui'
import { groupSessions, type AssistantChatSession } from './store'

type ReferenceIconName = 'panel' | 'new' | 'search'

export function SidebarPanelIcon({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M8 5.4541C8 5.42548 8.00155 5.39716 8.00391 5.36914C7.55522 5.37527 7.18036 5.38745 6.85449 5.41406C6.32513 5.45732 5.99243 5.53344 5.74121 5.6416L5.6377 5.69043C5.14381 5.94215 4.73058 6.32494 4.44238 6.79492L4.32715 7.00098C4.19296 7.26434 4.10023 7.61261 4.05078 8.21777C4.00041 8.83458 4 9.62723 4 10.7637V13.2363C4 14.3728 4.00039 15.1654 4.05078 15.7822C4.10023 16.3871 4.19298 16.7347 4.32715 16.998L4.44238 17.2041C4.73056 17.6741 5.14377 18.0568 5.6377 18.3086L5.74121 18.3574C5.99244 18.4656 6.32506 18.5417 6.85449 18.585C7.17941 18.6115 7.55304 18.6228 8 18.6289V5.4541ZM22 13.2363C22 14.3396 22.001 15.2273 21.9424 15.9443C21.8903 16.5821 21.7876 17.1524 21.5605 17.6816L21.4551 17.9063C20.9758 18.8468 20.211 19.6115 19.2705 20.0908C18.6783 20.3925 18.0373 20.5186 17.3086 20.5781C16.5914 20.6367 15.7032 20.6357 14.5996 20.6357H9.40039C9.27572 20.6357 9.15341 20.6339 9.03418 20.6338C9.02282 20.6342 9.01146 20.6357 9 20.6357C8.98557 20.6357 8.97131 20.6334 8.95703 20.6328C8.05556 20.632 7.31 20.6287 6.69141 20.5781C6.05356 20.526 5.48347 20.4235 4.9541 20.1963L4.73047 20.0908C3.84834 19.6413 3.12017 18.9412 2.6377 18.0801L2.54492 17.9063C2.24315 17.3139 2.11717 16.6732 2.05762 15.9443C1.99905 15.2273 2 14.3396 2 13.2363V10.7637C2 9.66008 1.99903 8.77186 2.05762 8.05469C2.11716 7.32598 2.24327 6.68595 2.54492 6.09375L2.6377 5.91895C3.12017 5.05789 3.8484 4.35763 4.73047 3.9082L4.9541 3.80274C5.48344 3.57561 6.05359 3.47301 6.69141 3.4209C7.40857 3.36231 8.29681 3.36328 9.40039 3.36328H14.5996C15.7032 3.36328 16.5914 3.36231 17.3086 3.4209C18.0373 3.48044 18.6773 3.60656 19.2695 3.9082L19.4443 4.00195C20.3052 4.48442 21.0057 5.21184 21.4551 6.09375L21.5605 6.31738C21.7877 6.84672 21.8903 7.41688 21.9424 8.05469C22.001 8.77186 22 9.66008 22 10.7637V13.2363ZM10 18.6357H14.5996C15.7361 18.6357 16.5287 18.6353 17.1455 18.585C17.7507 18.5355 18.0989 18.4428 18.3623 18.3086L18.5684 18.1934C19.0383 17.9051 19.4211 17.492 19.6729 16.998L19.7217 16.8945C19.8298 16.6434 19.906 16.3112 19.9492 15.7822C19.9996 15.1654 20 14.3728 20 13.2363V10.7637C20 9.62722 19.9996 8.83458 19.9492 8.21777C19.906 7.68841 19.8299 7.35572 19.7217 7.10449L19.6729 7.00098C19.4211 6.50707 19.0383 6.09385 18.5684 5.80567L18.3623 5.69043C18.0989 5.55623 17.7507 5.46351 17.1455 5.41406C16.5287 5.36369 15.736 5.36328 14.5996 5.36328H9.99609C9.99879 5.39319 10 5.42349 10 5.4541V18.6357Z" />
    </svg>
  )
}

export function NewChatBubbleIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 4.5C7.5271 4.5 4 7.91095 4 12C4 13.6958 4.5996 15.263 5.62036 16.5254C5.80473 16.7534 5.87973 17.0509 5.82551 17.339C5.72928 17.8505 5.60336 18.3503 5.45668 18.8401C6.08722 18.743 6.69878 18.6098 7.2983 18.4395C7.54758 18.3687 7.81461 18.3975 8.04312 18.5197C9.20727 19.1423 10.5566 19.5 12 19.5C16.4729 19.5 20 16.0891 20 12C20 7.91095 16.4729 4.5 12 4.5ZM2 12C2 6.70021 6.53177 2.5 12 2.5C17.4682 2.5 22 6.70021 22 12C22 17.2998 17.4682 21.5 12 21.5C10.3694 21.5 8.82593 21.1286 7.46141 20.4675C6.36717 20.7507 5.2423 20.9253 4.06155 20.9981C3.72191 21.019 3.39493 20.8658 3.19366 20.5915C2.9924 20.3171 2.94448 19.9592 3.06647 19.6415C3.35663 18.8859 3.6004 18.1448 3.77047 17.399C2.65693 15.8695 2 14.0088 2 12ZM12 8C12.5523 8 13 8.44772 13 9V11H15C15.5523 11 16 11.4477 16 12C16 12.5523 15.5523 13 15 13H13V15C13 15.5523 12.5523 16 12 16C11.4477 16 11 15.5523 11 15V13H9C8.44772 13 8 12.5523 8 12C8 11.4477 8.44772 11 9 11H11V9C11 8.44772 11.4477 8 12 8Z" />
    </svg>
  )
}

function ReferenceIcon({ name, size = 18 }: { name: ReferenceIconName; size?: number }) {
  switch (name) {
    case 'panel':
      return <SidebarPanelIcon size={size} />
    case 'new':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" />
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </svg>
      )
    case 'search':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="20" y1="20" x2="16.05" y2="16.05" />
        </svg>
      )
  }
}

export function AssistantKnotIcon({ size = 18, className }: { size?: number; strokeWidth?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path
        d="M11.9972 5.90071C11.5146 7.3625 10.7637 8.64904 9.70633 9.70636C8.64901 10.7637 7.36247 11.5146 5.90068 11.9972C7.35215 12.4718 8.64505 13.2104 9.71037 14.2517C10.7594 15.2771 11.5171 16.527 11.997 17.956C12.4691 16.5364 13.2145 15.2806 14.2475 14.2475C15.2806 13.2145 16.5364 12.4691 17.9559 11.9971C16.527 11.5171 15.277 10.7594 14.2517 9.7104C13.2104 8.64508 12.4717 7.35218 11.9972 5.90071ZM12.0015 1.75003C12.7277 1.75077 13.3378 2.29622 13.4195 3.01782C13.9224 7.45813 16.4402 10.1767 20.9478 10.5771C21.6855 10.6426 22.2508 11.261 22.25 12.0016C22.2492 12.7422 21.6825 13.3594 20.9446 13.4233C16.5007 13.808 13.8079 16.5008 13.4233 20.9447C13.3594 21.6825 12.7422 22.2492 12.0016 22.25C11.261 22.2509 10.6426 21.6856 10.577 20.9479C10.1766 16.4402 7.4581 13.9225 3.01779 13.4195C2.29619 13.3378 1.75074 12.7277 1.75 12.0015C1.74926 11.2753 2.29346 10.6641 3.01489 10.5809C7.51908 10.0614 10.0613 7.51911 10.5808 3.01492C10.664 2.29349 11.2753 1.74929 12.0015 1.75003Z"
        fill="currentColor"
      />
    </svg>
  )
}

function MessageCircle({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </svg>
  )
}

function CloseIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

function SessionItem({
  session,
  active,
  onSelect,
  onDelete,
}: {
  session: AssistantChatSession
  active: boolean
  onSelect: () => void
  onDelete: () => void
}) {
  return (
    <div
      className={clsx(
        'group relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition-colors',
        active
          ? 'bg-zinc-100 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
          : 'text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100'
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="min-w-0 flex-1 truncate py-0.5 text-left"
        title={session.title}
      >
        {session.title || 'New chat'}
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onDelete()
        }}
        aria-label={`Delete chat ${session.title}`}
        title="Delete chat"
        className={clsx(
          'flex size-6 shrink-0 items-center justify-center rounded-md text-[var(--color-smoke)] transition-opacity hover:bg-[var(--color-hairline)] hover:text-[var(--danger)]',
          active ? 'opacity-70 hover:opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
        )}
      >
        <Trash2 size={13} strokeWidth={1.75} />
      </button>
    </div>
  )
}

export function AssistantSider({
  sessions,
  activeId,
  collapsed,
  onToggleCollapse,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  mobile = false,
  onCloseMobile,
  hideCollapsedPill = false,
}: {
  sessions: AssistantChatSession[]
  activeId: string | null
  collapsed: boolean
  onToggleCollapse: () => void
  onNewChat: () => void
  onSelectSession: (chat: AssistantChatSession) => void
  onDeleteSession: (chatId: string) => void
  mobile?: boolean
  mobileOpen?: boolean
  onCloseMobile?: () => void
  hideCollapsedPill?: boolean
}) {
  const [now, setNow] = useState(Date.now)
  const groups = useMemo(() => groupSessions(sessions, now), [sessions, now])

  const expanded = !collapsed

  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [deleting, setDeleting] = useState<AssistantChatSession | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const refresh = () => {
      clearTimeout(timer)
      const time = Date.now()
      setNow(time)
      const midnight = new Date(time).setHours(24, 0, 0, 0)
      timer = setTimeout(refresh, midnight - time)
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    refresh()
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return sessions
    return sessions.filter((s) => (s.title || 'New chat').toLowerCase().includes(q))
  }, [sessions, searchQuery])

  const deleteModal = (
    <ConfirmDialog
      open={!!deleting}
      danger
      title="Delete chat?"
      description={
        deleting
          ? `Chat “${deleting.title}” will be permanently removed from your local chat history.`
          : undefined
      }
      confirmLabel="Delete"
      cancelLabel="Cancel"
      onConfirm={() => {
        if (deleting) {
          onDeleteSession(deleting.id)
          setDeleting(null)
        }
      }}
      onClose={() => setDeleting(null)}
    />
  )

  if (mobile || expanded) {
    return (
      <div className="relative flex h-full flex-col bg-white p-2 text-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
        <div className="flex h-11 shrink-0 items-center justify-between px-2.5">
          <div className="text-[13px] font-semibold tracking-tight text-zinc-800 dark:text-zinc-100">Assistant</div>
          <button
            type="button"
            aria-label="Close history panel"
            onClick={mobile ? onCloseMobile : onToggleCollapse}
            className="grid h-7 w-7 place-items-center rounded-full bg-zinc-100 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-800 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
          >
            <ReferenceIcon name="panel" size={16} />
          </button>
        </div>

        <div className="shrink-0 space-y-1.5 px-1 py-1.5">
          <button
            type="button"
            className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 text-[13px] font-medium text-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-all hover:border-zinc-300 hover:bg-zinc-50 active:scale-[0.98] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch') {
                const node = event.currentTarget
                node.style.setProperty(
                  '--scale',
                  String(Math.max(0.95, 1 - 4 / Math.max(node.clientWidth, 1))),
                )
              }
            }}
            onClick={() => {
              onNewChat()
              onCloseMobile?.()
            }}
          >
            <ReferenceIcon name="new" size={15} />
            <span>New chat</span>
          </button>
          <button
            type="button"
            className="flex h-9 w-full items-center gap-2.5 rounded-full border border-zinc-200/80 bg-zinc-50/70 px-3 text-[13px] text-zinc-500 transition-colors hover:border-zinc-300 hover:bg-white hover:text-zinc-800 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-100"
            onClick={() => setSearchOpen(true)}
          >
            <ReferenceIcon name="search" size={15} />
            <span>Search chats</span>
          </button>
        </div>

        <div className="mx-2 my-1.5 h-px bg-zinc-100 dark:bg-zinc-800" />

        <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-2">
          {groups.length === 0 ? (
            <p className="px-2.5 py-6 text-center text-[12px] text-zinc-400 dark:text-zinc-500">
              No saved chats
            </p>
          ) : (
            <div className="space-y-3">
              {groups.map((group) => (
                <div key={group.key}>
                  <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {group.sessions.map((session) => (
                      <SessionItem
                        key={session.id}
                        session={session}
                        active={session.id === activeId}
                        onSelect={() => {
                          onSelectSession(session)
                          onCloseMobile?.()
                        }}
                        onDelete={() => setDeleting(session)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <Dialog
          open={searchOpen}
          onClose={() => {
            setSearchOpen(false)
            setSearchQuery('')
          }}
          title="Search chats"
          roundedClassName="!rounded-[2rem]"
        >
          <input
            type="text"
            className="h-10 w-full rounded-full border border-[var(--color-hairline)] bg-[var(--color-paper)] px-4 text-[14px] text-[var(--color-obsidian)] placeholder:text-[var(--color-graphite)] focus:border-[var(--brand)] focus:outline-none"
            placeholder="Search chats…"
            value={searchQuery}
            autoFocus
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="mt-3 max-h-72 space-y-1 overflow-y-auto">
            <button
              type="button"
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] font-medium text-[var(--color-obsidian)] hover:bg-[var(--color-whisper)]"
              onClick={() => {
                onNewChat()
                setSearchOpen(false)
                setSearchQuery('')
                onCloseMobile?.()
              }}
            >
              <ReferenceIcon name="new" size={17} />
              <span>New chat</span>
            </button>
            {filteredSessions.length === 0 ? (
              <div className="px-3 py-6 text-center text-[13px] text-[var(--color-smoke)]">
                No matching chats
              </div>
            ) : (
              filteredSessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] text-[var(--color-obsidian)] hover:bg-[var(--color-whisper)]"
                  onClick={() => {
                    onSelectSession(s)
                    setSearchOpen(false)
                    setSearchQuery('')
                    onCloseMobile?.()
                  }}
                >
                  <MessageCircle size={17} />
                  <span className="truncate">{s.title || 'New chat'}</span>
                </button>
              ))
            )}
          </div>
        </Dialog>

        {deleteModal}
      </div>
    )
  }

  return (
    <>
      {collapsed ? (
        hideCollapsedPill ? null : (
          <div
            id="chat-navigation"
            data-state="collapsed"
            className="absolute top-0 left-0 z-20 mt-3 ml-4 hidden items-center gap-4 select-none md:flex"
          >
          <div className="box-border flex h-[40px] items-center gap-[2px] rounded-[100px] border border-[var(--color-hairline)] bg-[var(--color-paper)] px-[2px] shadow-[0_4px_12px_rgba(0,0,0,0.04)]">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              aria-expanded={false}
              aria-controls="chat-navigation"
              title="Expand sidebar"
              className="inline-flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[16px] text-[var(--color-obsidian)] transition-colors outline-none hover:bg-[var(--color-whisper)]"
            >
              <SidebarPanelIcon size={18} />
            </button>
            <button
              type="button"
              onClick={onNewChat}
              aria-label="New chat"
              title="New chat"
              className="inline-flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[16px] text-[var(--color-obsidian)] transition-colors outline-none hover:bg-[var(--color-whisper)]"
            >
              <NewChatBubbleIcon size={17} />
            </button>
          </div>
        </div>
        )
      ) : (
        <aside
          id="chat-navigation"
          aria-label="Chat navigation"
          data-state="expanded"
          className="relative hidden h-full w-[260px] shrink-0 flex-col border-r border-[var(--color-hairline)] bg-[var(--color-paper)] text-[var(--color-obsidian)] select-none md:flex"
        >
          {/* Top bar */}
          <div className="flex h-11 shrink-0 items-center justify-between px-2">
            <button
              type="button"
              className="flex size-8 items-center justify-center rounded-lg text-[var(--color-graphite)] transition-colors hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]"
              aria-label="Search chats"
              title="Search chats"
              onClick={() => setSearchOpen(true)}
            >
              <ReferenceIcon name="search" size={18} />
            </button>
            <button
              type="button"
              className="group/toggle flex size-8 items-center justify-center rounded-lg text-[var(--color-graphite)] transition-colors hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]"
              aria-label="Collapse sidebar"
              aria-expanded={true}
              aria-controls="chat-navigation"
              title="Collapse sidebar"
              onClick={onToggleCollapse}
            >
              <span className="hidden md:inline-flex">
                <ReferenceIcon name="panel" size={20} />
              </span>
              <span className="inline-flex md:hidden">
                <CloseIcon size={18} />
              </span>
            </button>
          </div>

          {/* Scroll area */}
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <nav className="space-y-0.5 pt-1">
              <button
                type="button"
                aria-label="New chat"
                onClick={onNewChat}
                className="flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13.5px] text-[var(--color-obsidian)] transition-colors hover:bg-[var(--color-whisper)]"
              >
                <ReferenceIcon name="new" size={18} />
                <span className="truncate">New chat</span>
              </button>
              <button
                type="button"
                aria-label="Search chats"
                onClick={() => setSearchOpen(true)}
                className="flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[13.5px] text-[var(--color-obsidian)] transition-colors hover:bg-[var(--color-whisper)]"
              >
                <ReferenceIcon name="search" size={18} />
                <span className="truncate">Search chats</span>
              </button>
            </nav>

            <div className="pt-5">
              <h3 className="px-2.5 pb-1.5 text-[12px] font-medium text-[var(--color-smoke)]">
                Recent
              </h3>
              <div className="space-y-0.5">
                {sessions.length === 0 ? (
                  <p className="px-2.5 py-2 text-[12.5px] text-[var(--color-smoke)]">
                    No saved chats
                  </p>
                ) : (
                  sessions.map((session) => (
                    <SessionItem
                      key={session.id}
                      session={session}
                      active={session.id === activeId}
                      onSelect={() => onSelectSession(session)}
                      onDelete={() => setDeleting(session)}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        </aside>
      )}

      <Dialog
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false)
          setSearchQuery('')
        }}
        title="Search chats"
        roundedClassName="!rounded-[2rem]"
      >
        <input
          type="text"
          className="h-10 w-full rounded-full border border-[var(--color-hairline)] bg-[var(--color-paper)] px-4 text-[14px] text-[var(--color-obsidian)] placeholder:text-[var(--color-graphite)] focus:border-[var(--brand)] focus:outline-none"
          placeholder="Search chats…"
          value={searchQuery}
          autoFocus
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <div className="mt-3 max-h-72 space-y-1 overflow-y-auto">
          <button
            type="button"
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] font-medium text-[var(--color-obsidian)] hover:bg-[var(--color-whisper)]"
            onClick={() => {
              onNewChat()
              setSearchOpen(false)
              setSearchQuery('')
            }}
          >
            <ReferenceIcon name="new" size={17} />
            <span>New chat</span>
          </button>
          {filteredSessions.length === 0 ? (
            <div className="px-3 py-6 text-center text-[13px] text-[var(--color-smoke)]">
              No matching chats
            </div>
          ) : (
            filteredSessions.map((s) => (
              <button
                key={s.id}
                type="button"
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13.5px] text-[var(--color-obsidian)] hover:bg-[var(--color-whisper)]"
                onClick={() => {
                  onSelectSession(s)
                  setSearchOpen(false)
                  setSearchQuery('')
                }}
              >
                <MessageCircle size={17} />
                <span className="truncate">{s.title || 'New chat'}</span>
              </button>
            ))
          )}
        </div>
      </Dialog>

      {deleteModal}
    </>
  )
}
