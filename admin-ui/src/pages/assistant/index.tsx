import clsx from 'clsx'
import {
  AlertCircle,
  ArrowUp,
  AtSign,
  Braces,
  Check,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  Database,
  FileText,
  HardDrive,
  KeyRound,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  ScrollText,
  Square,
  Table2,
  Terminal,
  Workflow,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import {
  forwardRef,
  Fragment,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import {
  api,
  type AssistantArtifact,
  type AssistantAttachment,
  type AssistantMode,
  type AssistantToolCall,
  type TableInfo,
} from '../../api'
import {
  Button,
  CodeBlock,
  CopyButton,
  Dialog,
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
  ResizablePanel,
  toast,
} from '../../components/ui'
import { navigate } from '../../lib/router'
import { loadTabs, newId as newSqlTabId, saveTabs } from '../sql-editor/store'
import { AssistantMarkdown } from './markdown'
import { HistorySearchDropdown } from './history-dropdown'
import { AssistantSider, NewChatBubbleIcon, SidebarPanelIcon } from './sider'
import {
  deriveChatTitle,
  loadActiveChatId,
  loadChats,
  loadSiderCollapsed,
  sanitizeTimeline,
  saveActiveChatId,
  saveChats,
  saveSiderCollapsed,
  type AssistantChatSession,
  type AssistantMessageItem,
  type AssistantSegment,
  type StoredArtifact,
  type TimelineItem,
  type UserMessageItem,
} from './store'

const LEGACY_STATE_KEY = 'pwb_assistant_legacy_state_v1'
const MODE_STORAGE_KEY = 'pwb_assistant_mode_v1'

const WRITE_TOOL_NAMES = new Set([
  'execute_sql',
  'create_rls_policy',
  'drop_rls_policy',
  'update_auth_config',
  'create_user',
  'update_user',
  'delete_user',
  'create_bucket',
  'delete_bucket',
  'set_storage_quota',
  'set_edge_secret',
  'delete_edge_secret',
  'schedule_cron_job',
  'unschedule_cron_job',
  'manage_queue',
])

const SCOPE_ATTACHMENTS: { label: string; kind: 'scope'; icon: typeof KeyRound; description: string }[] = [
  { label: 'auth-config', kind: 'scope', icon: KeyRound, description: 'GoTrue settings, providers & password policy' },
  { label: 'users', kind: 'scope', icon: KeyRound, description: 'Auth users & roles' },
  { label: 'storage', kind: 'scope', icon: HardDrive, description: 'Buckets, objects & quota' },
  { label: 'edge-functions', kind: 'scope', icon: Zap, description: 'Edge functions & secrets' },
  { label: 'automations', kind: 'scope', icon: Workflow, description: 'pg_cron jobs, pgmq queues & webhooks' },
  { label: 'logs', kind: 'scope', icon: ScrollText, description: 'Recent server request & runtime logs' },
]

function loadMode(): AssistantMode {
  try {
    localStorage.removeItem(LEGACY_STATE_KEY)
    const val = localStorage.getItem(MODE_STORAGE_KEY)
    return val === 'ask' ? 'ask' : 'manage'
  } catch {
    return 'manage'
  }
}

function openSqlInEditor(sql: string) {
  const { tabs } = loadTabs()
  const nextId = newSqlTabId()
  saveTabs([...tabs, { id: nextId, queryId: null, sql }], nextId)
  navigate('sql')
}

function TokenizedPrompt({ text }: { text: string }) {
  const parts = text.split(/(@[a-zA-Z0-9_.-]+)/g)
  return (
    <span className="whitespace-pre-wrap break-words">
      {parts.map((part, i) =>
        part.startsWith('@') && part.length > 1 ? (
          <span
            key={i}
            className="mx-0.5 inline-flex items-center rounded bg-[#db4b07]/10 dark:bg-[#fcf2ee]/18 px-1.5 py-0.5 font-mono text-[13px] font-medium"
          >
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </span>
  )
}

function AttachmentToken({
  item,
  onRemove,
}: {
  item: AssistantAttachment
  onRemove?: () => void
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-2.5 py-0.5 text-[12px] font-medium text-neutral-800 dark:text-neutral-200">
      {item.kind === 'table' ? (
        <Table2 size={12} strokeWidth={1.75} className="text-neutral-500" />
      ) : (
        <Wrench size={12} strokeWidth={1.75} className="text-neutral-500" />
      )}
      <span className="font-mono text-[11.5px]">
        {item.schema && item.schema !== 'public' ? `${item.schema}.${item.label}` : item.label}
      </span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${item.label}`}
          className="ml-0.5 rounded-full p-0.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100"
        >
          <X size={11} strokeWidth={2} />
        </button>
      )}
    </span>
  )
}

type ToolStatus = AssistantToolCall['status'] | 'pending'

function formatToolDuration(ms?: number): string | undefined {
  if (ms === undefined) return undefined
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

function ToolStatusIcon({ status }: { status: ToolStatus }) {
  if (status === 'pending') {
    return <CircleDashed size={14} strokeWidth={1.85} className="shrink-0 text-neutral-400 dark:text-neutral-500" />
  }
  if (status === 'running') {
    return <Loader2 size={14} strokeWidth={2} className="shrink-0 animate-spin text-neutral-500 dark:text-neutral-400" />
  }
  if (status === 'error') {
    return <AlertCircle size={14} strokeWidth={2} className="shrink-0 text-[#de282f] dark:text-[#ff6764]" />
  }
  return <Check size={14} strokeWidth={2.25} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
}

function ChatToolCallRow({
  call,
  trailing,
}: {
  call: AssistantToolCall
  trailing?: React.ReactNode
}) {
  const duration = formatToolDuration(call.durationMs)
  return (
    <div className="flex flex-col rounded-xl px-2.5 py-1.5 transition-colors hover:bg-neutral-200/50 dark:hover:bg-neutral-800/70">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <ToolStatusIcon status={call.status} />
          <span className="shrink-0 font-mono text-[12.5px] font-medium text-neutral-900 dark:text-neutral-100">
            {call.name}
          </span>
          {call.target && (
            <span className="truncate font-mono text-[12px] text-neutral-500 dark:text-neutral-400">
              {call.target}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {duration && (
            <span className="font-mono text-[11.5px] tabular-nums text-neutral-400 dark:text-neutral-500">
              {duration}
            </span>
          )}
          {trailing}
        </div>
      </div>
      {call.status === 'error' && call.summary && (
        <p className="mt-1 pl-[22px] text-[12px] leading-[1.4] text-[#de282f] dark:text-[#ff6764]">
          {call.summary}
        </p>
      )}
    </div>
  )
}

function ChatToolCalls({
  calls,
  defaultIsExpanded = false,
}: {
  calls: AssistantToolCall[]
  defaultIsExpanded?: boolean
}) {
  const [expanded, setExpanded] = useState(defaultIsExpanded)

  if (calls.length === 0) return null

  if (calls.length === 1) {
    return (
      <div className="mb-2.5 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-100/70 dark:bg-neutral-900/70 p-1">
        <ChatToolCallRow call={calls[0]} />
      </div>
    )
  }

  const runningCall = [...calls].reverse().find((c) => c.status === 'running')
  const errorCall = [...calls].reverse().find((c) => c.status === 'error')
  const surfaceCall = runningCall ?? errorCall ?? calls[calls.length - 1]
  const overallStatus: ToolStatus = runningCall ? 'running' : errorCall ? 'error' : 'complete'
  const totalDurationMs = calls.every((c) => c.durationMs !== undefined)
    ? calls.reduce((acc, c) => acc + (c.durationMs ?? 0), 0)
    : undefined
  const totalDuration = formatToolDuration(totalDurationMs)

  return (
    <div className="mb-2.5 rounded-2xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-100/70 dark:bg-neutral-900/70 p-1">
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-expanded={false}
          className="w-full text-left"
        >
          <ChatToolCallRow
            call={surfaceCall}
            trailing={
              <span className="inline-flex items-center gap-1.5">
                <span className="rounded-md bg-neutral-200/80 dark:bg-neutral-800 px-1.5 py-0.5 font-mono text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                  +{calls.length - 1}
                </span>
                <ChevronDown size={14} strokeWidth={1.75} className="text-neutral-400 dark:text-neutral-500" />
              </span>
            }
          />
        </button>
      ) : (
        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => setExpanded(false)}
            aria-expanded={true}
            className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-neutral-200/50 dark:hover:bg-neutral-800/70"
          >
            <span className="flex items-center gap-2 text-[12.5px] font-medium text-neutral-700 dark:text-neutral-300">
              <ToolStatusIcon status={overallStatus} />
              <span>{calls.length} tool calls</span>
            </span>
            <span className="flex items-center gap-2">
              {totalDuration && (
                <span className="font-mono text-[11.5px] tabular-nums text-neutral-400 dark:text-neutral-500">
                  {totalDuration}
                </span>
              )}
              <ChevronDown
                size={14}
                strokeWidth={1.75}
                className="rotate-180 text-neutral-400 dark:text-neutral-500 transition-transform"
              />
            </span>
          </button>
          <div className="flex flex-col gap-0.5 border-t border-neutral-200/70 dark:border-neutral-800/80 pt-1">
            {calls.map((call) => (
              <ChatToolCallRow key={call.id} call={call} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function ArtifactIcon({ kind }: { kind: AssistantArtifact['kind'] }) {
  if (kind === 'sql') return <Database size={16} strokeWidth={1.75} className="shrink-0 text-neutral-500" />
  if (kind === 'json') return <Braces size={16} strokeWidth={1.75} className="shrink-0 text-neutral-500" />
  return <FileText size={16} strokeWidth={1.75} className="shrink-0 text-neutral-500" />
}

function ArtifactCard({
  artifact,
  active,
  onOpen,
}: {
  artifact: AssistantArtifact
  active: boolean
  onOpen: () => void
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={clsx(
        'flex w-full max-w-[380px] items-center gap-3 rounded-2xl border p-3 text-left transition-colors',
        active
          ? 'border-neutral-400 dark:border-neutral-600 bg-white dark:bg-neutral-900'
          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-100/70 dark:hover:bg-neutral-800/70'
      )}
    >
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950">
        <ArtifactIcon kind={artifact.kind} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium text-neutral-900 dark:text-neutral-100">{artifact.title}</p>
        <p className="truncate text-[12px] text-neutral-500 dark:text-neutral-400">
          {artifact.subtitle || (artifact.kind === 'sql' ? 'SQL script' : artifact.kind === 'json' ? 'JSON config' : 'Document')}
        </p>
      </div>
      <ChevronRight size={15} strokeWidth={1.75} className="shrink-0 text-neutral-400" />
    </button>
  )
}

type MessageInputHandle = {
  setText: (text: string) => void
  focus: () => void
}

type MessageInputProps = {
  submitPrompt: (prompt: string) => void
  stopResponse: () => void | Promise<void>
  generating: boolean
  placeholder?: string
  attachments: AssistantAttachment[]
  onRemoveAttachment: (index: number) => void
  mode: AssistantMode
  onModeChange: (mode: AssistantMode) => void
  hasMessages: boolean
  onResetChat: () => void
  hasArtifact: boolean
  onOpenArtifactPanel: () => void
  pickerOpen: boolean
  setPickerOpen: (open: boolean | ((prev: boolean) => boolean)) => void
  pickerQuery: string
  setPickerQuery: (q: string) => void
  tables: TableInfo[]
  onAddAttachment: (att: AssistantAttachment) => void
  inWidget?: boolean
}

const MessageInput = forwardRef<MessageInputHandle, MessageInputProps>(function MessageInput(
  {
    submitPrompt,
    stopResponse,
    generating,
    placeholder = 'Ask anything',
    attachments,
    onRemoveAttachment,
    mode,
    onModeChange,
    hasMessages,
    onResetChat,
    hasArtifact,
    onOpenArtifactPanel,
    pickerOpen,
    setPickerOpen,
    pickerQuery,
    setPickerQuery,
    tables,
    onAddAttachment,
    inWidget = false,
  },
  ref
) {
  const [prompt, setPrompt] = useState('')
  const inputShellElement = useRef<HTMLDivElement>(null)
  const gridElement = useRef<HTMLDivElement>(null)
  const textareaEl = useRef<HTMLTextAreaElement>(null)
  const [isStopping, setIsStopping] = useState(false)
  const isStoppingRef = useRef(false)
  const [isMultiline, setIsMultiline] = useState(false)
  const isMultilineRef = useRef(false)
  const [isMobile, setIsMobile] = useState(false)

  const responsePendingRef = useRef(generating)
  responsePendingRef.current = generating

  const promptRef = useRef(prompt)
  promptRef.current = prompt

  const resetHeight = () => {
    if (!textareaEl.current) return
    textareaEl.current.style.overflow = 'hidden'
    textareaEl.current.style.height = 'auto'
    setIsMultiline(false)
    isMultilineRef.current = false
  }

  const handleSubmit = () => {
    if (responsePendingRef.current || isStoppingRef.current) return
    const current = promptRef.current
    if (current.trim()) {
      submitPrompt(current)
      setPrompt('')
      promptRef.current = ''
      resetHeight()
    }
  }

  const handleStopResponse = async () => {
    if (isStoppingRef.current) return
    isStoppingRef.current = true
    setIsStopping(true)
    try {
      await stopResponse()
    } finally {
      isStoppingRef.current = false
      setIsStopping(false)
    }
  }

  const updateChatInputHeight = useCallback(() => {
    if (typeof window === 'undefined' || !inputShellElement.current) return
    document.documentElement.style.setProperty(
      '--chat-input-height',
      `${Math.ceil(inputShellElement.current.offsetHeight)}px`
    )
  }, [])

  const KEYBOARD_MIN_INSET = 120
  const vvHeightBaseline = useRef(0)

  const updateKeyboardInset = useCallback(() => {
    if (typeof window === 'undefined') return
    const vv = window.visualViewport
    const isIos = document.documentElement.classList.contains('ios')
    if (!isIos || !vv) {
      document.documentElement.style.setProperty('--chat-keyboard-inset', '0px')
      updateChatInputHeight()
      return
    }
    if (vv.height > vvHeightBaseline.current) vvHeightBaseline.current = vv.height
    const raw = Math.max(0, vvHeightBaseline.current - vv.height)
    const inset = raw >= KEYBOARD_MIN_INSET ? Math.round(raw) : 0
    document.documentElement.style.setProperty('--chat-keyboard-inset', `${inset}px`)
    updateChatInputHeight()
  }, [updateChatInputHeight])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    if (e.key === 'Enter' && !e.shiftKey && window.innerWidth >= 768) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const _rafId = useRef<number>(0)

  const adjustHeight = useCallback(() => {
    if (!textareaEl.current) return
    cancelAnimationFrame(_rafId.current)
    const nextMultiline = promptRef.current.includes('\n')
    if (nextMultiline !== isMultilineRef.current) {
      isMultilineRef.current = nextMultiline
      flushSync(() => {
        setIsMultiline(nextMultiline)
      })
    }
    const el = textareaEl.current
    el.style.transition = 'none'
    el.style.overflow = 'hidden'
    el.style.height = 'auto'
    const scrollH = el.scrollHeight
    const next = Math.min(scrollH, 240)
    el.style.height = `${next}px`
    el.style.overflow = scrollH > 240 ? 'auto' : 'hidden'
    const finalMultiline = scrollH > 44 || nextMultiline
    isMultilineRef.current = finalMultiline
    setIsMultiline(finalMultiline)
  }, [])

  useEffect(() => {
    _rafId.current = requestAnimationFrame(adjustHeight)
  }, [prompt, adjustHeight])

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const text = e.clipboardData?.getData('text')
    if (text === undefined) return
    e.preventDefault()
    const trimmed = text.trim()
    const el = e.currentTarget
    const start = el.selectionStart ?? 0
    const end = el.selectionEnd ?? 0
    const current = promptRef.current
    const nextPrompt = current.slice(0, start) + trimmed + current.slice(end)
    setPrompt(nextPrompt)
    promptRef.current = nextPrompt
    requestAnimationFrame(() => {
      el.selectionStart = el.selectionEnd = start + trimmed.length
      adjustHeight()
    })
  }

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    setIsMobile(mq.matches)
    const mqHandler = (ev: MediaQueryListEvent) => setIsMobile(ev.matches)
    mq.addEventListener('change', mqHandler)

    if (window.innerWidth >= 768) {
      window.setTimeout(() => textareaEl.current?.focus(), 0)
    }

    let resizeObserver: ResizeObserver | null = null
    updateKeyboardInset()
    updateChatInputHeight()
    if (inputShellElement.current && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateChatInputHeight)
      resizeObserver.observe(inputShellElement.current)
    }
    window.visualViewport?.addEventListener('resize', updateKeyboardInset)
    window.visualViewport?.addEventListener('scroll', updateKeyboardInset)
    window.addEventListener('resize', updateKeyboardInset)

    return () => {
      mq.removeEventListener('change', mqHandler)
      window.visualViewport?.removeEventListener('resize', updateKeyboardInset)
      window.visualViewport?.removeEventListener('scroll', updateKeyboardInset)
      window.removeEventListener('resize', updateKeyboardInset)
      resizeObserver?.disconnect()
    }
  }, [updateKeyboardInset, updateChatInputHeight])

  useImperativeHandle(ref, () => ({
    setText: (text: string) => {
      setPrompt(text)
      promptRef.current = text
    },
    focus: () => {
      textareaEl.current?.focus()
    },
  }))

  const filteredTables = tables.filter((t) => t.name.toLowerCase().includes(pickerQuery.trim().toLowerCase()))
  const filteredScopes = SCOPE_ATTACHMENTS.filter(
    (s) =>
      s.label.toLowerCase().includes(pickerQuery.trim().toLowerCase()) ||
      s.description.toLowerCase().includes(pickerQuery.trim().toLowerCase())
  )

  const plusMenu = (
    <Menu>
      <MenuTrigger asChild>
        <button
          type="button"
          aria-label="Add"
          className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-black dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          <Plus size={20} strokeWidth={1.85} />
        </button>
      </MenuTrigger>
      <MenuContent align="start" side="top">
        <MenuLabel>PWB Assistant</MenuLabel>
        <MenuItem onSelect={() => setPickerOpen(true)}>
          <AtSign size={14} strokeWidth={1.75} />
          <span>Attach context (@)</span>
        </MenuItem>
        {hasArtifact && (
          <MenuItem onSelect={onOpenArtifactPanel}>
            <FileText size={14} strokeWidth={1.75} />
            <span>Show artifact</span>
          </MenuItem>
        )}
        {hasMessages && (
          <MenuItem onSelect={onResetChat}>
            <RotateCcw size={14} strokeWidth={1.75} />
            <span>New chat</span>
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuLabel>Mode</MenuLabel>
        <MenuItem onSelect={() => onModeChange('manage')}>
          <Wrench size={14} strokeWidth={1.75} />
          <span>Manage (read & write)</span>
          {mode === 'manage' && <Check size={13} className="ml-auto" />}
        </MenuItem>
        <MenuItem onSelect={() => onModeChange('ask')}>
          <ScrollText size={14} strokeWidth={1.75} />
          <span>Ask (read-only)</span>
          {mode === 'ask' && <Check size={13} className="ml-auto" />}
        </MenuItem>
      </MenuContent>
    </Menu>
  )

  return (
    <>
      <div
        className={clsx(
          'assistant-input-container w-full',
          inWidget ? 'chat-input-shell--widget' : 'chat-input-shell'
        )}
        ref={inputShellElement}
      >
        <div className="bg-transparent pt-5">
          <div className="mx-auto max-w-3xl px-2.5">
            <div className="relative pb-2.5">
              {pickerOpen && (
                <>
                  <div className="pointer-events-auto fixed inset-0 z-40" onClick={() => setPickerOpen(false)} />
                  <div className="oai-panel pointer-events-auto absolute bottom-full left-0 z-50 mb-2 w-[320px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[1.5rem]">
                    <div className="border-b border-neutral-200 dark:border-neutral-800 px-3 py-2">
                      <input
                        autoFocus
                        value={pickerQuery}
                        onChange={(e) => setPickerQuery(e.target.value)}
                        placeholder="Attach table or scope…"
                        className="w-full bg-transparent text-[13px] text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none"
                      />
                    </div>
                    <div className="max-h-64 overflow-y-auto p-1.5">
                      {filteredTables.length > 0 && (
                        <>
                          <p className="px-2 py-1 font-mono text-[10.5px] font-medium uppercase tracking-wider text-neutral-400">
                            Tables (public)
                          </p>
                          {filteredTables.map((t) => (
                            <button
                              key={t.name}
                              type="button"
                              onClick={() => onAddAttachment({ kind: 'table', label: t.name, schema: 'public' })}
                              className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-[13px] text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <Table2 size={13} strokeWidth={1.75} className="shrink-0 text-neutral-500" />
                                <span className="truncate font-mono text-[12.5px]">{t.name}</span>
                              </span>
                              <span className="shrink-0 font-mono text-[11px] text-neutral-500 tabular-nums">
                                {t.rowCount}
                              </span>
                            </button>
                          ))}
                        </>
                      )}
                      {filteredScopes.length > 0 && (
                        <>
                          <p className="mt-1 px-2 py-1 font-mono text-[10.5px] font-medium uppercase tracking-wider text-neutral-400">
                            Workspace scopes
                          </p>
                          {filteredScopes.map((s) => {
                            const Icon = s.icon
                            return (
                              <button
                                key={s.label}
                                type="button"
                                onClick={() => onAddAttachment({ kind: 'scope', label: s.label })}
                                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] text-neutral-900 dark:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                              >
                                <Icon size={13} strokeWidth={1.75} className="shrink-0 text-neutral-500" />
                                <span className="font-mono text-[12px]">{s.label}</span>
                                <span className="ml-auto truncate text-[11px] text-neutral-500">{s.description}</span>
                              </button>
                            )
                          })}
                        </>
                      )}
                      {filteredTables.length === 0 && filteredScopes.length === 0 && (
                        <p className="px-2 py-4 text-center text-[12.5px] text-neutral-400">No matches</p>
                      )}
                    </div>
                  </div>
                </>
              )}

              {attachments.length > 0 && (
                <div className="pointer-events-auto mb-2 flex flex-wrap gap-1.5 px-2">
                  {attachments.map((att, idx) => (
                    <AttachmentToken
                      key={`${att.kind}-${att.label}-${idx}`}
                      item={att}
                      onRemove={() => onRemoveAttachment(idx)}
                    />
                  ))}
                </div>
              )}

              <form
                className="pointer-events-auto w-full"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (responsePendingRef.current) void handleStopResponse()
                  else handleSubmit()
                }}
              >
                <div
                  ref={gridElement}
                  className={
                    'input-shell-grid gap-x-2 gap-y-1 items-center bg-white dark:bg-neutral-900 px-2 py-1.5 border-[0.5px] border-neutral-200 dark:border-neutral-800 shadow-[0_4px_24px_rgba(0,0,0,0.10)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.4)] w-full rounded-[2rem]' +
                    (isMultiline ? ' input-shell-grid--multiline' : '')
                  }
                >
                  {!isMobile && (
                    <div className="relative shrink-0" style={{ gridArea: 'plus' }}>
                      {plusMenu}
                    </div>
                  )}

                  {isMobile && (
                    <div className="relative shrink-0" style={{ gridArea: 'plus' }}>
                      {plusMenu}
                    </div>
                  )}

                  <textarea
                    ref={textareaEl}
                    id="chat-textarea"
                    value={prompt}
                    onChange={(e) => {
                      const val = e.target.value
                      setPrompt(val)
                      promptRef.current = val
                    }}
                    onKeyDown={handleKeyDown}
                    onPaste={handlePaste}
                    onInput={adjustHeight}
                    placeholder={placeholder}
                    disabled={generating && isStopping}
                    rows={1}
                    style={{ gridArea: 'text' }}
                    className="bg-transparent pl-2 pr-1 py-1.5 text-[16px] font-medium text-black dark:text-neutral-100 placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none disabled:opacity-60 resize-none leading-normal overflow-y-auto max-h-[240px] scrollbar-none w-full"
                  />

                  <button
                    type="submit"
                    aria-label={generating ? 'Stop' : 'Send'}
                    className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-white hover:bg-[var(--brand-hover)] transition-colors"
                    style={{ gridArea: 'submit' }}
                  >
                    {generating ? (
                      <Square size={14} strokeWidth={2} className="fill-current" />
                    ) : (
                      <ArrowUp size={20} strokeWidth={2.25} />
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .assistant-header {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          z-index: 15;
          isolation: isolate;
          pointer-events: none;
        }

        .assistant-header::before {
          content: '';
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          background: linear-gradient(
            to bottom,
            rgba(253, 252, 253, 0.92) 0%,
            rgba(253, 252, 253, 0.75) 60%,
            rgba(253, 252, 253, 0) 100%
          );
          mask-image: linear-gradient(to bottom, black 0%, black 75%, transparent 100%);
          -webkit-mask-image: linear-gradient(to bottom, black 0%, black 75%, transparent 100%);
        }

        @media (max-width: 767px) {
          .assistant-header::before {
            background: linear-gradient(
              to bottom,
              rgba(253, 252, 253, 0.92) 0%,
              rgba(253, 252, 253, 0.75) 65%,
              rgba(253, 252, 253, 0) 100%
            );
          }
        }

        .dark .assistant-header::before,
        [data-theme="dark"] .assistant-header::before,
        [data-ds-dark-theme] .assistant-header::before {
          background: linear-gradient(
            to bottom,
            rgba(33, 33, 33, 0.92) 0%,
            rgba(33, 33, 33, 0.75) 60%,
            rgba(33, 33, 33, 0) 100%
          );
        }

        @media (max-width: 767px) {
          .dark .assistant-header::before,
          [data-theme="dark"] .assistant-header::before,
          [data-ds-dark-theme] .assistant-header::before {
            background: linear-gradient(
              to bottom,
              rgba(33, 33, 33, 0.92) 0%,
              rgba(33, 33, 33, 0.75) 65%,
              rgba(33, 33, 33, 0) 100%
            );
          }
        }

        .assistant-input-container {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          z-index: 20;
          isolation: isolate;
          pointer-events: none;
        }

        .assistant-input-container::before {
          content: '';
          position: absolute;
          inset: 0;
          z-index: -1;
          pointer-events: none;
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          background: linear-gradient(
            to top,
            rgba(253, 252, 253, 0.92) 0%,
            rgba(253, 252, 253, 0.75) 60%,
            rgba(253, 252, 253, 0) 100%
          );
          mask-image: linear-gradient(to top, black 0%, black 75%, transparent 100%);
          -webkit-mask-image: linear-gradient(to top, black 0%, black 75%, transparent 100%);
        }

        .dark .assistant-input-container::before,
        [data-theme="dark"] .assistant-input-container::before,
        [data-ds-dark-theme] .assistant-input-container::before {
          background: linear-gradient(
            to top,
            rgba(33, 33, 33, 0.92) 0%,
            rgba(33, 33, 33, 0.75) 60%,
            rgba(33, 33, 33, 0) 100%
          );
        }

        @media (max-width: 767px) {
          .chat-input-shell {
            position: fixed;
            left: 0;
            right: 0;
            bottom: var(--chat-keyboard-inset, 0px);
            z-index: 30;
            transition: bottom 120ms ease-out;
            padding-bottom: env(safe-area-inset-bottom, 0px);
          }
        }

        #chat-textarea {
          line-height: 1.5;
          overflow-y: hidden;
        }

        #chat-textarea::-webkit-scrollbar {
          display: none;
        }

        #chat-textarea {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }

        .input-shell-grid {
          display: grid;
          grid-template-columns: auto 1fr auto;
          grid-template-rows: auto;
          grid-template-areas: "plus text submit";
        }

        .input-shell-grid--multiline {
          grid-template-rows: auto auto;
          grid-template-areas:
            "text text text"
            "plus . submit";
        }
      `}</style>
    </>
  )
})

export function AssistantPage({ widget = false }: { widget?: boolean }) {
  const [initialState] = useState(() => {
    const savedChats = loadChats()
    const savedActiveId = loadActiveChatId()
    const matched = savedActiveId ? savedChats.find((c) => c.id === savedActiveId) ?? null : null
    return {
      chats: savedChats,
      activeChat: matched,
    }
  })

  const [chats, setChats] = useState<AssistantChatSession[]>(initialState.chats)
  const [activeChatId, setActiveChatId] = useState<string | null>(initialState.activeChat?.id ?? null)
  const [siderCollapsed, setSiderCollapsed] = useState<boolean>(() => loadSiderCollapsed())
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false)

  const [mode, setMode] = useState<AssistantMode>(() => initialState.activeChat?.mode ?? loadMode())
  const [timeline, setTimeline] = useState<TimelineItem[]>(() => initialState.activeChat?.timeline ?? [])
  const [artifacts, setArtifacts] = useState<Record<string, StoredArtifact>>(
    () => initialState.activeChat?.artifacts ?? {}
  )
  const [activeArtifactId, setActiveArtifactId] = useState<string | null>(
    () => initialState.activeChat?.activeArtifactId ?? null
  )
  const [activeVersionIndex, setActiveVersionIndex] = useState<number | null>(null)
  const [isDesktopPanelOpen, setIsDesktopPanelOpen] = useState<boolean>(false)
  const [isMobileDialogOpen, setIsMobileDialogOpen] = useState(false)

  const [attachments, setAttachments] = useState<AssistantAttachment[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const [tables, setTables] = useState<TableInfo[]>([])
  const [streaming, setStreaming] = useState(false)
  const [runningArtifactSql, setRunningArtifactSql] = useState(false)

  const rootRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<MessageInputHandle>(null)
  const abortRef = useRef<AbortController | null>(null)
  const titleGenInFlightRef = useRef<Set<string>>(new Set())

  const upsertChatSession = useCallback(
    (
      chatId: string,
      nextTimeline: TimelineItem[],
      nextArtifacts: Record<string, StoredArtifact>,
      nextActiveArtifactId: string | null,
      nextMode: AssistantMode
    ) => {
      if (nextTimeline.length === 0) return
      const now = new Date().toISOString()
      const cleanedTimeline = sanitizeTimeline(nextTimeline)

      setChats((prev) => {
        const existing = prev.find((c) => c.id === chatId)
        const title = existing?.titleGenerated ? existing.title : deriveChatTitle(cleanedTimeline)
        const updated: AssistantChatSession = {
          id: chatId,
          title,
          titleGenerated: existing?.titleGenerated,
          createdAt: existing?.createdAt ?? cleanedTimeline[0]?.createdAt ?? now,
          updatedAt: now,
          mode: nextMode,
          timeline: cleanedTimeline,
          artifacts: nextArtifacts,
          activeArtifactId: nextActiveArtifactId,
        }
        const next = [updated, ...prev.filter((c) => c.id !== chatId)]
        saveChats(next)
        return next
      })
    },
    []
  )

  useEffect(() => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, mode)
    } catch {
      // Ignore storage quota errors
    }
  }, [mode])

  useEffect(() => {
    saveActiveChatId(activeChatId)
  }, [activeChatId])

  useEffect(() => {
    saveSiderCollapsed(siderCollapsed)
  }, [siderCollapsed])

  useEffect(() => {
    if (!streaming && activeChatId && timeline.length > 0) {
      upsertChatSession(activeChatId, timeline, artifacts, activeArtifactId, mode)
    }
  }, [streaming, activeChatId, timeline, artifacts, activeArtifactId, mode, upsertChatSession])

  useEffect(() => {
    if (streaming || !activeChatId || timeline.length === 0) return
    const existing = chats.find((c) => c.id === activeChatId)
    if (existing?.titleGenerated || titleGenInFlightRef.current.has(activeChatId)) return

    const hasUser = timeline.some((m) => m.kind === 'user' && m.text.trim().length > 0)
    const hasCompletedReply = timeline.some(
      (m) => m.kind === 'assistant' && !m.streaming && (m.text.trim().length > 0 || m.toolCalls.length > 0)
    )
    if (!hasUser || !hasCompletedReply) return

    titleGenInFlightRef.current.add(activeChatId)
    const chatIdForTitle = activeChatId
    const promptMessages = timeline
      .filter((m) => m.text.trim().length > 0)
      .slice(0, 4)
      .map((m) => ({ role: m.kind, text: m.text }))

    api
      .assistantTitle(promptMessages)
      .then((res) => {
        const nextTitle = res.title?.trim()
        if (!nextTitle) return
        setChats((prev) => {
          const updated = prev.map((c) =>
            c.id === chatIdForTitle ? { ...c, title: nextTitle, titleGenerated: true } : c
          )
          saveChats(updated)
          return updated
        })
      })
      .catch(() => {
        // Keep derived fallback title if title generation fails
      })
      .finally(() => {
        titleGenInFlightRef.current.delete(chatIdForTitle)
      })
  }, [streaming, activeChatId, timeline, chats])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    api
      .tables()
      .then(setTables)
      .catch(() => setTables([]))
  }, [])

  const lastItem = timeline[timeline.length - 1]
  const lastTextLen = lastItem?.text.length ?? 0
  const lastToolsLen = lastItem?.kind === 'assistant' ? lastItem.toolCalls.length : 0

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [timeline.length, streaming, lastTextLen, lastToolsLen])

  const activeChat = useMemo(
    () => (activeChatId ? chats.find((c) => c.id === activeChatId) ?? null : null),
    [chats, activeChatId]
  )

  const activeArtifactRecord = activeArtifactId ? artifacts[activeArtifactId] : undefined
  const activeArtifact: AssistantArtifact | null = useMemo(() => {
    if (!activeArtifactRecord || activeArtifactRecord.versions.length === 0) return null
    const idx =
      activeVersionIndex !== null &&
      activeVersionIndex >= 0 &&
      activeVersionIndex < activeArtifactRecord.versions.length
        ? activeVersionIndex
        : activeArtifactRecord.versions.length - 1
    return activeArtifactRecord.versions[idx]
  }, [activeArtifactRecord, activeVersionIndex])

  const resolvedVersionIdx = useMemo(() => {
    if (!activeArtifactRecord || activeArtifactRecord.versions.length === 0) return 0
    if (
      activeVersionIndex !== null &&
      activeVersionIndex >= 0 &&
      activeVersionIndex < activeArtifactRecord.versions.length
    ) {
      return activeVersionIndex
    }
    return activeArtifactRecord.versions.length - 1
  }, [activeArtifactRecord, activeVersionIndex])

  const openArtifact = (artifactId: string) => {
    setActiveArtifactId(artifactId)
    setActiveVersionIndex(null)
    const width = rootRef.current?.offsetWidth ?? window.innerWidth
    if (widget || width <= 767) {
      setIsMobileDialogOpen(true)
    } else {
      setIsDesktopPanelOpen(true)
    }
  }

  const addAttachment = (item: AssistantAttachment) => {
    setAttachments((prev) => {
      if (prev.some((p) => p.kind === item.kind && p.label === item.label && p.schema === item.schema)) {
        return prev
      }
      return [...prev, item]
    })
    setPickerOpen(false)
    setPickerQuery('')
    inputRef.current?.focus()
  }

  const handleRunSql = async (sql: string) => {
    try {
      const res = await api.sql(sql)
      if (!res.ok) {
        toast.error(res.error || 'SQL execution failed')
        return
      }
      const msg =
        res.rows && res.rows.length > 0
          ? `Returned ${res.rows.length} row(s) in ${res.ms ?? 0}ms`
          : `Executed successfully in ${res.ms ?? 0}ms`
      toast.success(msg)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'SQL execution failed')
    }
  }

  const resetChat = () => {
    abortRef.current?.abort()
    if (activeChatId && timeline.length > 0) {
      upsertChatSession(activeChatId, timeline, artifacts, activeArtifactId, mode)
    }
    setStreaming(false)
    setActiveChatId(null)
    setTimeline([])
    setArtifacts({})
    setActiveArtifactId(null)
    setActiveVersionIndex(null)
    setIsDesktopPanelOpen(false)
    setIsMobileDialogOpen(false)
    setAttachments([])
    setMobileHistoryOpen(false)
    inputRef.current?.focus()
  }

  const selectChat = (chat: AssistantChatSession) => {
    if (chat.id === activeChatId) {
      setMobileHistoryOpen(false)
      return
    }
    abortRef.current?.abort()
    if (activeChatId && timeline.length > 0) {
      upsertChatSession(activeChatId, timeline, artifacts, activeArtifactId, mode)
    }
    setStreaming(false)
    setActiveChatId(chat.id)
    setTimeline(sanitizeTimeline(chat.timeline))
    setArtifacts(chat.artifacts ?? {})
    setActiveArtifactId(chat.activeArtifactId ?? null)
    setActiveVersionIndex(null)
    setMode(chat.mode ?? 'manage')
    setIsDesktopPanelOpen(false)
    setIsMobileDialogOpen(false)
    setAttachments([])
    setMobileHistoryOpen(false)
  }

  const deleteChat = (chatId: string) => {
    setChats((prev) => {
      const next = prev.filter((c) => c.id !== chatId)
      saveChats(next)
      return next
    })
    if (chatId === activeChatId) {
      abortRef.current?.abort()
      setStreaming(false)
      setActiveChatId(null)
      setTimeline([])
      setArtifacts({})
      setActiveArtifactId(null)
      setActiveVersionIndex(null)
      setIsDesktopPanelOpen(false)
      setIsMobileDialogOpen(false)
      setAttachments([])
    }
  }

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim()
    if (!text || streaming) return

    const chatId = activeChatId ?? crypto.randomUUID()
    if (!activeChatId) {
      setActiveChatId(chatId)
    }

    const now = new Date().toISOString()
    const userMsg: UserMessageItem = {
      id: crypto.randomUUID(),
      kind: 'user',
      createdAt: now,
      text,
      attachments: attachments.length > 0 ? [...attachments] : undefined,
    }
    const assistantId = crypto.randomUUID()
    const assistantMsg: AssistantMessageItem = {
      id: assistantId,
      kind: 'assistant',
      createdAt: now,
      text: '',
      toolCalls: [],
      segments: [],
      artifactIds: [],
      streaming: true,
    }

    const nextTimeline = [...timeline, userMsg, assistantMsg]
    setTimeline(nextTimeline)
    upsertChatSession(chatId, nextTimeline, artifacts, activeArtifactId, mode)
    setAttachments([])
    setPickerOpen(false)
    setStreaming(true)

    const controller = new AbortController()
    abortRef.current = controller
    let appliedWorkspaceChanges = false

    const conversationHistory = nextTimeline
      .filter((item) => item.id !== assistantId)
      .map((item) => ({
        role: item.kind,
        text: item.text,
        attachments: item.kind === 'user' ? item.attachments : undefined,
      }))

    try {
      await api.assistantChat(
        {
          messages: conversationHistory,
          mode,
          activeArtifact,
        },
        {
          signal: controller.signal,
          onEvent: (ev) => {
            if (ev.type === 'tool_start') {
              const newCall: AssistantToolCall = {
                id: ev.id,
                name: ev.name,
                target: ev.target,
                status: 'running',
              }
              setTimeline((prev) =>
                prev.map((m) => {
                  if (m.id !== assistantId || m.kind !== 'assistant') return m
                  const segs = m.segments ? [...m.segments] : []
                  const last = segs[segs.length - 1]
                  if (last && last.kind === 'tools') {
                    segs[segs.length - 1] = { kind: 'tools', calls: [...last.calls, newCall] }
                  } else {
                    segs.push({ kind: 'tools', calls: [newCall] })
                  }
                  return {
                    ...m,
                    toolCalls: [...m.toolCalls, newCall],
                    segments: segs,
                  }
                })
              )
            } else if (ev.type === 'tool_end') {
              if (ev.status === 'complete' && WRITE_TOOL_NAMES.has(ev.name)) {
                appliedWorkspaceChanges = true
              }
              const patchCall = (tc: AssistantToolCall) =>
                tc.id === ev.id
                  ? { ...tc, status: ev.status, durationMs: ev.durationMs, summary: ev.summary }
                  : tc
              setTimeline((prev) =>
                prev.map((m) => {
                  if (m.id !== assistantId || m.kind !== 'assistant') return m
                  const segs = (m.segments ?? []).map((seg) =>
                    seg.kind === 'tools' ? { ...seg, calls: seg.calls.map(patchCall) } : seg
                  )
                  return {
                    ...m,
                    toolCalls: m.toolCalls.map(patchCall),
                    segments: segs,
                  }
                })
              )
            } else if (ev.type === 'artifact') {
              setArtifacts((prev) => {
                const existing = prev[ev.artifact.id]
                const versions = existing ? [...existing.versions, ev.artifact] : [ev.artifact]
                return { ...prev, [ev.artifact.id]: { id: ev.artifact.id, versions } }
              })
              setActiveArtifactId(ev.artifact.id)
              setActiveVersionIndex(null)
              const width = rootRef.current?.offsetWidth ?? window.innerWidth
              if (width > 767) setIsDesktopPanelOpen(true)

              setTimeline((prev) =>
                prev.map((m) =>
                  m.id === assistantId && m.kind === 'assistant'
                    ? {
                        ...m,
                        artifactIds: m.artifactIds.includes(ev.artifact.id)
                          ? m.artifactIds
                          : [...m.artifactIds, ev.artifact.id],
                      }
                    : m
                )
              )
            } else if (ev.type === 'text_delta') {
              setTimeline((prev) =>
                prev.map((m) => {
                  if (m.id !== assistantId || m.kind !== 'assistant') return m
                  const segs = m.segments ? [...m.segments] : []
                  const last = segs[segs.length - 1]
                  const needsSep = Boolean(m.text && last?.kind === 'tools')
                  if (last && last.kind === 'text') {
                    segs[segs.length - 1] = { kind: 'text', text: last.text + ev.delta }
                  } else {
                    segs.push({ kind: 'text', text: ev.delta })
                  }
                  return {
                    ...m,
                    text: m.text + (needsSep ? '\n\n' : '') + ev.delta,
                    segments: segs,
                  }
                })
              )
            } else if (ev.type === 'error') {
              setTimeline((prev) =>
                prev.map((m) =>
                  m.id === assistantId && m.kind === 'assistant'
                    ? { ...m, error: ev.message, streaming: false }
                    : m
                )
              )
            } else if (ev.type === 'done') {
              setTimeline((prev) =>
                prev.map((m) =>
                  m.id === assistantId && m.kind === 'assistant' ? { ...m, streaming: false } : m
                )
              )
            }
          },
        }
      )
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        const message = e instanceof Error ? e.message : 'Assistant request failed'
        setTimeline((prev) =>
          prev.map((m) =>
            m.id === assistantId && m.kind === 'assistant' ? { ...m, error: message, streaming: false } : m
          )
        )
        toast.error(message)
      }
    } finally {
      abortRef.current = null
      setStreaming(false)
      setTimeline((prev) =>
        prev.map((m) => (m.id === assistantId && m.kind === 'assistant' ? { ...m, streaming: false } : m))
      )
      if (appliedWorkspaceChanges) {
        api
          .tables()
          .then(setTables)
          .catch(() => {})
      }
    }
  }

  const renderArtifactActions = (showClose: boolean) => {
    if (!activeArtifact || !activeArtifactRecord) return null
    const totalVersions = activeArtifactRecord.versions.length
    return (
      <div className="flex items-center gap-1">
        {totalVersions > 1 && (
          <Menu>
            <MenuTrigger asChild>
              <Button variant="ghost" size="xs" className="font-mono text-[12px]">
                <span>v{resolvedVersionIdx + 1}</span>
                <ChevronDown size={12} strokeWidth={1.75} />
              </Button>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuLabel>Version</MenuLabel>
              {[...activeArtifactRecord.versions].reverse().map((_, revIdx) => {
                const idx = totalVersions - 1 - revIdx
                const isLatest = idx === totalVersions - 1
                return (
                  <MenuItem key={idx} onSelect={() => setActiveVersionIndex(idx)}>
                    <span className="font-mono">v{idx + 1}</span>
                    {isLatest && <span className="text-[11.5px] text-neutral-500">(current)</span>}
                    {idx === resolvedVersionIdx && <Check size={13} className="ml-auto" />}
                  </MenuItem>
                )
              })}
            </MenuContent>
          </Menu>
        )}

        {activeArtifact.kind === 'sql' && (
          <>
            <Button
              variant="ghost"
              size="xs"
              disabled={runningArtifactSql}
              onClick={async () => {
                setRunningArtifactSql(true)
                await handleRunSql(activeArtifact.content)
                setRunningArtifactSql(false)
              }}
            >
              {runningArtifactSql ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} strokeWidth={2} />}
              <span>Run SQL</span>
            </Button>
            <Button variant="ghost" size="xs" onClick={() => openSqlInEditor(activeArtifact.content)}>
              <Terminal size={12} strokeWidth={1.75} />
              <span>SQL Editor</span>
            </Button>
          </>
        )}

        <CopyButton value={activeArtifact.content} label={activeArtifact.title} size="iconXs" iconSize={13} />

        {showClose && (
          <Button
            variant="ghost"
            size="iconXs"
            aria-label="Close artifact panel"
            onClick={() => setIsDesktopPanelOpen(false)}
          >
            <X size={14} strokeWidth={1.75} />
          </Button>
        )}
      </div>
    )
  }

  const renderArtifactBody = () => {
    if (!activeArtifact) return null
    if (activeArtifact.kind === 'document') {
      return (
        <div className="mx-auto w-full max-w-[680px]">
          <h2 className="mb-4 text-[22px] leading-[1.25] font-semibold tracking-[-0.015em] text-neutral-900 dark:text-neutral-100">
            {activeArtifact.title}
          </h2>
          <AssistantMarkdown
            content={activeArtifact.content}
            onRunSql={handleRunSql}
            onOpenSql={openSqlInEditor}
          />
        </div>
      )
    }
    if (activeArtifact.kind === 'sql') {
      return (
        <div className="mx-auto w-full max-w-[720px] space-y-3">
          <CodeBlock code={activeArtifact.content} lang="sql" gutter />
        </div>
      )
    }
    return (
      <div className="mx-auto w-full max-w-[720px]">
        <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
          <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 px-4 py-2">
            <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-neutral-500">JSON</span>
            <CopyButton value={activeArtifact.content} label="JSON" />
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-[1.6] text-neutral-900 dark:text-neutral-100">
            <code>{activeArtifact.content}</code>
          </pre>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={rootRef}
      className="relative flex h-full min-w-0 bg-[var(--color-paper)] text-[var(--color-obsidian)]"
    >
      {!widget && (
        <AssistantSider
          sessions={chats}
          activeId={activeChatId}
          collapsed={siderCollapsed}
          onToggleCollapse={() => setSiderCollapsed((c) => !c)}
          onNewChat={resetChat}
          onSelectSession={selectChat}
          onDeleteSession={deleteChat}
        />
      )}

      {mobileHistoryOpen && (
        <div
          className={clsx('inset-0 flex', widget ? 'absolute z-40' : 'fixed z-50 md:hidden')}
          role="dialog"
          aria-modal="true"
          aria-label="Chat history"
        >
          <div
            className={clsx(widget ? 'absolute inset-0 bg-black/40' : 'fixed inset-0 bg-black/40')}
            onClick={() => setMobileHistoryOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85%] border-r border-[var(--color-hairline)] bg-[var(--color-paper)] shadow-[var(--oai-shadow-panel-lg)]">
            <AssistantSider
              mobile
              mobileOpen={mobileHistoryOpen}
              onCloseMobile={() => setMobileHistoryOpen(false)}
              sessions={chats}
              activeId={activeChatId}
              collapsed={false}
              onToggleCollapse={() => setMobileHistoryOpen(false)}
              onNewChat={resetChat}
              onSelectSession={selectChat}
              onDeleteSession={deleteChat}
            />
          </aside>
        </div>
      )}

      <main className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-[var(--color-paper)]">
        <div
          className={clsx(
            'assistant-header flex items-center justify-between gap-2 px-4',
            !widget && 'pr-14 md:pr-4',
            !widget && siderCollapsed ? 'h-14 md:h-[60px] md:pt-2 md:pl-28' : 'h-14'
          )}
        >
          <div className="pointer-events-auto flex min-w-0 items-center gap-2">
            {widget ? (
              <HistorySearchDropdown
                sessions={chats}
                activeId={activeChatId}
                onSelectSession={selectChat}
                onDeleteSession={deleteChat}
                onNewChat={resetChat}
              />
            ) : (
              <Button
                variant="ghost"
                size="xs"
                className="md:hidden"
                onClick={() => setMobileHistoryOpen(true)}
                aria-expanded={mobileHistoryOpen}
                aria-label="Open chat history"
              >
                <SidebarPanelIcon size={18} />
                <span>History</span>
              </Button>
            )}
            <span className="truncate text-[13px] font-medium text-[var(--color-graphite)]">
              {activeChat ? activeChat.title : 'New chat'}
            </span>
          </div>

          <button
            type="button"
            onClick={resetChat}
            title="New chat"
            aria-label="New chat"
            className={clsx(
              'pointer-events-auto grid h-9 w-9 shrink-0 place-items-center rounded-full border border-zinc-200/80 bg-white text-zinc-500 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:text-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100',
              !widget && siderCollapsed && 'md:hidden'
            )}
          >
            <NewChatBubbleIcon size={16} />
          </button>
        </div>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <div
            className={clsx(
              'min-h-full w-full max-w-3xl mx-auto px-4 pt-16 flex flex-col gap-4',
              widget
                ? 'pb-[calc(var(--chat-input-height,96px)+16px)]'
                : 'pb-[calc(var(--chat-input-height,96px)+env(safe-area-inset-bottom,0px)+16px)]'
            )}
          >
            {timeline.length === 0 && (
              <div className="m-auto text-center text-[var(--color-smoke)] text-sm">
                Start a conversation
              </div>
            )}

            {timeline.map((item) => {
              if (item.kind === 'user') {
                return (
                  <div key={item.id} className="self-end max-w-[80%] flex flex-col items-end gap-1.5">
                    {item.attachments && item.attachments.length > 0 && (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {item.attachments.map((att, idx) => (
                          <AttachmentToken key={`${att.kind}-${att.label}-${idx}`} item={att} />
                        ))}
                      </div>
                    )}
                    <div className="rounded-3xl bg-[#fcf2ee] text-[#db4b07] dark:bg-[#db4b07] dark:text-[#fcf2ee] px-4 py-2.5 text-[16px] font-[450] whitespace-pre-wrap">
                      <TokenizedPrompt text={item.text} />
                    </div>
                  </div>
                )
              }

              const segments: AssistantSegment[] = item.segments ?? [
                ...(item.toolCalls.length > 0 ? [{ kind: 'tools' as const, calls: item.toolCalls }] : []),
                ...(item.text ? [{ kind: 'text' as const, text: item.text }] : []),
              ]
              const lastSeg = segments[segments.length - 1]
              const waitingForFollowupText =
                !!item.streaming &&
                (segments.length === 0 ||
                  (lastSeg?.kind === 'tools' && lastSeg.calls.every((c) => c.status !== 'running')))

              return (
                <div
                  key={item.id}
                  className="self-start max-w-[80%] px-1 py-1 text-[16px] font-[450] text-neutral-900 dark:text-neutral-100"
                >
                  {segments.map((seg, idx) =>
                    seg.kind === 'tools' ? (
                      seg.calls.length > 0 ? (
                        <div key={`tools-${idx}`} className={idx > 0 ? 'mt-2' : ''}>
                          <ChatToolCalls calls={seg.calls} />
                        </div>
                      ) : null
                    ) : seg.text ? (
                      <div key={`text-${idx}`} className={idx > 0 ? 'mt-1.5' : ''}>
                        <AssistantMarkdown
                          content={seg.text}
                          compact
                          onRunSql={handleRunSql}
                          onOpenSql={openSqlInEditor}
                        />
                      </div>
                    ) : null
                  )}

                  {waitingForFollowupText && (
                    <div className="mt-1 text-[16px] font-[450] text-neutral-400 dark:text-neutral-500">…</div>
                  )}

                  {item.artifactIds.length > 0 && (
                    <div className="mt-2 flex flex-col gap-2">
                      {item.artifactIds.map((artId) => {
                        const rec = artifacts[artId]
                        const latest = rec?.versions[rec.versions.length - 1]
                        if (!latest) return null
                        return (
                          <ArtifactCard
                            key={artId}
                            artifact={latest}
                            active={activeArtifactId === artId && (isDesktopPanelOpen || isMobileDialogOpen)}
                            onOpen={() => openArtifact(artId)}
                          />
                        )
                      })}
                    </div>
                  )}

                  {item.error && (
                    <div className="mt-2 flex items-start gap-2 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3.5 py-2.5 text-[13px] text-[#de282f] dark:text-[#ff6764]">
                      <AlertCircle size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                      <span>{item.error}</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        <MessageInput
          ref={inputRef}
          submitPrompt={(prompt) => void sendMessage(prompt)}
          stopResponse={() => abortRef.current?.abort()}
          generating={streaming}
          attachments={attachments}
          onRemoveAttachment={(idx) => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
          mode={mode}
          onModeChange={setMode}
          hasMessages={timeline.length > 0}
          onResetChat={resetChat}
          hasArtifact={!!activeArtifact}
          onOpenArtifactPanel={() => {
            if (!activeArtifactId) return
            openArtifact(activeArtifactId)
          }}
          pickerOpen={pickerOpen}
          setPickerOpen={setPickerOpen}
          pickerQuery={pickerQuery}
          setPickerQuery={setPickerQuery}
          tables={tables}
          onAddAttachment={addAttachment}
          inWidget={widget}
        />
      </main>

      {/* Desktop resizable artifact panel */}
      {isDesktopPanelOpen && activeArtifact && (
        <ResizablePanel
          id="assistant-artifact"
          axis="x"
          side="right"
          defaultSize={520}
          min={360}
          max={820}
          className="hidden h-full flex-col border-l border-[var(--color-hairline)] bg-[var(--color-paper)] md:flex"
        >
          <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-hairline)] px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <ArtifactIcon kind={activeArtifact.kind} />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-neutral-900 dark:text-neutral-100">
                  {activeArtifact.title}
                </p>
                <p className="truncate text-[11px] text-neutral-500">
                  {activeArtifact.subtitle || activeArtifact.kind.toUpperCase()}
                </p>
              </div>
            </div>
            {renderArtifactActions(true)}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-6">{renderArtifactBody()}</div>
        </ResizablePanel>
      )}

      {/* Mobile artifact dialog */}
      <Dialog
        open={isMobileDialogOpen && !!activeArtifact}
        onClose={() => setIsMobileDialogOpen(false)}
        wide
        title={
          <div className="flex items-center gap-2">
            {activeArtifact && <ArtifactIcon kind={activeArtifact.kind} />}
            <span className="truncate">{activeArtifact?.title ?? 'Artifact'}</span>
          </div>
        }
      >
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-3">
          <span className="text-[12px] text-neutral-500">
            {activeArtifact?.subtitle || activeArtifact?.kind.toUpperCase()}
          </span>
          {renderArtifactActions(false)}
        </div>
        {renderArtifactBody()}
      </Dialog>
    </div>
  )
}
