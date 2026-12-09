import clsx from 'clsx'
import { ArrowUpRight, Clock, Plus, Search, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { AssistantChatSession } from './store'

export function HistorySearchDropdown({
  sessions,
  activeId,
  onSelectSession,
  onDeleteSession,
  onNewChat,
}: {
  sessions: AssistantChatSession[]
  activeId: string | null
  onSelectSession: (chat: AssistantChatSession) => void
  onDeleteSession: (chatId: string) => void
  onNewChat: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(-1)
  const wrapRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listId = useId()

  const visibleSessions = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? sessions.filter((s) => (s.title || 'New chat').toLowerCase().includes(q)) : sessions
  }, [sessions, query])

  useEffect(() => {
    setActive(-1)
  }, [query])

  useEffect(() => {
    if (!expanded) return
    const close = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node) && !query) setExpanded(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [expanded, query])

  const expand = () => {
    setExpanded(true)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const collapse = () => {
    setExpanded(false)
    setQuery('')
    requestAnimationFrame(() => buttonRef.current?.focus())
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      if (query) setQuery('')
      else collapse()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (visibleSessions.length) setActive((a) => (a + 1) % visibleSessions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (visibleSessions.length) setActive((a) => (a <= 0 ? visibleSessions.length - 1 : a - 1))
    } else if (e.key === 'Enter' && active >= 0 && visibleSessions[active]) {
      e.preventDefault()
      onSelectSession(visibleSessions[active])
      collapse()
    }
  }

  return (
    <div
      ref={wrapRef}
      className={clsx(
        'relative flex flex-col items-start font-sans transition-all duration-200',
        expanded ? 'w-full max-w-[300px]' : 'w-9'
      )}
    >
      <div
        className={clsx(
          'relative flex h-9 items-center overflow-hidden rounded-full border bg-white transition-all duration-200 dark:bg-zinc-900',
          expanded
            ? 'w-full border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-10px_rgba(0,0,0,0.12)] focus-within:border-zinc-300 focus-within:ring-4 focus-within:ring-zinc-100 dark:border-zinc-700 dark:focus-within:border-zinc-600 dark:focus-within:ring-zinc-800/80'
            : 'w-9 border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-zinc-800'
        )}
      >
        <button
          ref={buttonRef}
          type="button"
          aria-label={expanded ? 'Search chats' : 'Open search'}
          aria-expanded={expanded}
          onClick={() => (expanded ? inputRef.current?.focus() : expand())}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-zinc-500 transition-colors hover:text-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-400/60 dark:text-zinc-400 dark:hover:text-zinc-100"
        >
          {expanded ? (
            <Search className="h-4 w-4" />
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M2.954 7.807A1 1 0 0 0 3.968 9c.064.002.13-.003.196-.014l3-.5a1 1 0 0 0-.328-1.972l-.778.13a8 8 0 1 1-2.009 6.247 1 1 0 0 0-1.988.219C2.614 18.11 6.852 22 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2a9.975 9.975 0 0 0-7.434 3.312l-.08-.476a1 1 0 0 0-1.972.328l.44 2.643ZM12 7a1 1 0 0 1 1 1v3.586l2.207 2.207a1 1 0 0 1-1.414 1.414l-2.5-2.5A1 1 0 0 1 11 12V8a1 1 0 0 1 1-1Z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </button>

        {expanded && (
          <>
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKey}
              placeholder="Search chats…"
              aria-label="Search chats"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
              className="h-full min-w-0 flex-1 bg-transparent pr-1.5 text-[13px] text-zinc-800 outline-none placeholder:text-zinc-400 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            <button
              type="button"
              aria-label={query ? 'Clear search' : 'Close search'}
              onClick={() => {
                if (query) {
                  setQuery('')
                  inputRef.current?.focus()
                } else {
                  collapse()
                }
              }}
              className="mr-1.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/60 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
            >
              <X className="h-3 w-3" />
            </button>
          </>
        )}
      </div>

      {expanded && (
        <div
          style={{ transformOrigin: 'top center' }}
          className="absolute inset-x-0 top-full z-50 mt-1.5 rounded-[1.5rem] border border-zinc-200/80 bg-white p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_16px_40px_-12px_rgba(0,0,0,0.14)] dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-[0_16px_40px_-12px_rgba(0,0,0,0.7)]"
        >
          <div className="flex items-center justify-between px-2.5 pb-1 pt-1.5">
            <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Recent
            </p>
          </div>

          <ul
            id={listId}
            role="listbox"
            aria-label="Recent chats"
            onMouseLeave={() => setActive(-1)}
            className="max-h-60 overflow-y-auto"
          >
            {visibleSessions.map((session, i) => {
              const isSelected = session.id === activeId
              return (
                <li
                  key={session.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={active === i || isSelected}
                  onMouseEnter={() => setActive(i)}
                  className="group relative"
                >
                  {(active === i || isSelected) && (
                    <span className="absolute inset-0 rounded-xl bg-zinc-100 dark:bg-zinc-800" />
                  )}
                  <div className="relative flex items-center gap-2 px-2 py-1.5">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => {
                        onSelectSession(session)
                        collapse()
                      }}
                      className={clsx(
                        'min-w-0 flex-1 truncate text-left text-[12.5px] outline-none',
                        isSelected
                          ? 'font-medium text-zinc-900 dark:text-zinc-100'
                          : 'text-zinc-600 dark:text-zinc-300'
                      )}
                      title={session.title}
                    >
                      {session.title || 'New chat'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${session.title || 'New chat'} from recent chats`}
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteSession(session.id)
                      }}
                      className={clsx(
                        'grid h-5 w-5 place-items-center rounded-full text-zinc-400 transition-opacity hover:bg-zinc-200 hover:text-zinc-700 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/50 dark:text-zinc-500 dark:hover:bg-zinc-700 dark:hover:text-zinc-200',
                        active === i ? 'opacity-100' : 'opacity-0'
                      )}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>

          {visibleSessions.length === 0 && (
            <p className="px-2.5 py-2 text-[12px] text-zinc-400 dark:text-zinc-500">
              {query ? `No chats matching “${query}”` : 'No recent chats'}
            </p>
          )}

          <div className="mx-2.5 my-2 h-px bg-zinc-100 dark:bg-zinc-800" />

          <div className="flex flex-wrap gap-1.5 px-2 pb-1.5">
            <button
              type="button"
              onClick={() => {
                onNewChat()
                collapse()
              }}
              className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] text-zinc-600 transition-colors hover:border-zinc-300 hover:bg-white hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/50 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
            >
              <Plus className="h-4 w-4" />
              New chat
              <ArrowUpRight className="h-3 w-3 text-zinc-400" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
