import { useSyncExternalStore } from 'react'
import type {
  AssistantArtifact,
  AssistantAttachment,
  AssistantMode,
  AssistantToolCall,
} from '../../api'

export interface ChatItemBase {
  id: string
  createdAt: string
}

export interface UserMessageItem extends ChatItemBase {
  kind: 'user'
  text: string
  attachments?: AssistantAttachment[]
}

export type AssistantSegment =
  | { kind: 'text'; text: string }
  | { kind: 'tools'; calls: AssistantToolCall[] }

export interface AssistantMessageItem extends ChatItemBase {
  kind: 'assistant'
  text: string
  toolCalls: AssistantToolCall[]
  segments?: AssistantSegment[]
  artifactIds: string[]
  streaming?: boolean
  error?: string
}

export type TimelineItem = UserMessageItem | AssistantMessageItem

export interface StoredArtifact {
  id: string
  versions: AssistantArtifact[]
}

export interface AssistantChatSession {
  id: string
  title: string
  titleGenerated?: boolean
  createdAt: string
  updatedAt: string
  mode: AssistantMode
  timeline: TimelineItem[]
  artifacts: Record<string, StoredArtifact>
  activeArtifactId: string | null
}

export interface SessionGroup {
  key: string
  label: string
  sessions: AssistantChatSession[]
}

const CHATS_STORAGE_KEY = 'pwb_assistant_chats_v1'
const ACTIVE_CHAT_STORAGE_KEY = 'pwb_assistant_active_chat_v1'
const SIDER_COLLAPSED_STORAGE_KEY = 'pwb_assistant_sider_collapsed_v1'
const MAX_SAVED_CHATS = 50

export function sanitizeTimeline(timeline: TimelineItem[]): TimelineItem[] {
  return timeline.map((item) =>
    item.kind === 'assistant' && item.streaming ? { ...item, streaming: false } : item
  )
}

export function deriveChatTitle(timeline: TimelineItem[]): string {
  const firstUser = timeline.find((m): m is UserMessageItem => m.kind === 'user')
  if (!firstUser) return 'New chat'
  const clean = firstUser.text.replace(/\s+/g, ' ').trim()
  if (!clean) return 'New chat'
  return clean.length > 48 ? clean.slice(0, 48) + '…' : clean
}

export function loadChats(): AssistantChatSession[] {
  try {
    const raw = localStorage.getItem(CHATS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return (parsed as AssistantChatSession[])
      .filter((c) => c && typeof c.id === 'string' && Array.isArray(c.timeline))
      .map((c) => ({
        ...c,
        timeline: sanitizeTimeline(c.timeline),
        artifacts: c.artifacts ?? {},
        activeArtifactId: c.activeArtifactId ?? null,
      }))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, MAX_SAVED_CHATS)
  } catch {
    return []
  }
}

export function saveChats(chats: AssistantChatSession[]): void {
  try {
    const trimmed = [...chats]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, MAX_SAVED_CHATS)
      .map((c) => ({
        ...c,
        timeline: sanitizeTimeline(c.timeline),
      }))
    localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(trimmed))
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActiveChatId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_CHAT_STORAGE_KEY) || null
  } catch {
    return null
  }
}

export function saveActiveChatId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_CHAT_STORAGE_KEY, id)
    else localStorage.removeItem(ACTIVE_CHAT_STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
}

export function loadSiderCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDER_COLLAPSED_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveSiderCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(SIDER_COLLAPSED_STORAGE_KEY, collapsed ? 'true' : 'false')
  } catch {
    // Ignore storage errors
  }
}

export function groupSessions(sessions: AssistantChatSession[], nowMs: number): SessionGroup[] {
  const startOfToday = new Date(nowMs)
  startOfToday.setHours(0, 0, 0, 0)
  const todayMs = startOfToday.getTime()
  const yesterdayMs = todayMs - 86_400_000
  const weekMs = todayMs - 7 * 86_400_000

  const buckets: Record<'today' | 'yesterday' | 'week' | 'older', AssistantChatSession[]> = {
    today: [],
    yesterday: [],
    week: [],
    older: [],
  }

  for (const s of sessions) {
    const ts = new Date(s.updatedAt).getTime()
    if (ts >= todayMs) buckets.today.push(s)
    else if (ts >= yesterdayMs) buckets.yesterday.push(s)
    else if (ts >= weekMs) buckets.week.push(s)
    else buckets.older.push(s)
  }

  const out: SessionGroup[] = []
  if (buckets.today.length > 0) out.push({ key: 'today', label: 'Today', sessions: buckets.today })
  if (buckets.yesterday.length > 0) out.push({ key: 'yesterday', label: 'Yesterday', sessions: buckets.yesterday })
  if (buckets.week.length > 0) out.push({ key: 'week', label: 'Previous 7 days', sessions: buckets.week })
  if (buckets.older.length > 0) out.push({ key: 'older', label: 'Older', sessions: buckets.older })
  return out
}

export interface AssistantHeaderBridge {
  title: string
  siderCollapsed: boolean
  onToggleDesktopSider: () => void
  onOpenMobileHistory: () => void
  onNewChat: () => void
}

let headerBridge: AssistantHeaderBridge | null = null
const headerBridgeListeners = new Set<() => void>()

export function setAssistantHeaderBridge(next: AssistantHeaderBridge | null): void {
  headerBridge = next
  headerBridgeListeners.forEach((fn) => fn())
}

function subscribeHeaderBridge(fn: () => void): () => void {
  headerBridgeListeners.add(fn)
  return () => {
    headerBridgeListeners.delete(fn)
  }
}

function getHeaderBridge(): AssistantHeaderBridge | null {
  return headerBridge
}

export function useAssistantHeaderBridge(): AssistantHeaderBridge | null {
  return useSyncExternalStore(subscribeHeaderBridge, getHeaderBridge, getHeaderBridge)
}

