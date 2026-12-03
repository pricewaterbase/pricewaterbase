import { FolderPlus, PanelLeft, Plus, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api'
import { Badge, Button, Checkbox, ConfirmDialog, Dialog, Input, Label, ResizablePanel, Spinner, Tabs, toast } from '../../components/ui'
import { navigate, useRoute } from '../../lib/router'
import { BucketPolicies } from './bucket-policies'
import { BucketSettings } from './bucket-settings'
import { FileBrowser } from './file-browser'

export interface Bucket {
  id: string
  name: string
  public: boolean
  file_size_limit?: number | null
  allowed_mime_types?: string[] | null
  created_at?: string
}

/** Storage: bucket rail + Files / Settings / Policies tabs per bucket. */
export function StoragePage() {
  const [buckets, setBuckets] = useState<Bucket[] | null>(null)
  const [tab, setTab] = useState('files')
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<Bucket | null>(null)
  const [bucketsOpen, setBucketsOpen] = useState(false)

  const { section } = useRoute()

  const load = useCallback(async () => {
    try {
      const b = (await api.buckets()) as Bucket[]
      setBuckets(b)
      return b
    } catch {
      setBuckets([])
      return []
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (buckets === null) return <Spinner />

  const active = buckets.find((b) => b.id === section) ?? null

  // keep the URL honest: /_/storage/<bucket>
  if (!active && buckets.length > 0 && section === null) {
    navigate('storage', buckets[0].id, { replace: true })
  }

  async function del(b: Bucket) {
    try {
      await api.deleteBucket(b.id)
      toast.success(`Deleted bucket ${b.id}`)
      const next = await load()
      navigate('storage', next[0]?.id ?? null, { replace: true })
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const railBody = (
    <>
      <div className="px-3 pb-3 pt-2">
        <Button variant="default" size="xs" className="w-full" onClick={() => { setCreating(true); setBucketsOpen(false) }}>
          <Plus size={12} /> New bucket
        </Button>
      </div>
      <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
        {buckets.map((b) => {
          const isActive = active?.id === b.id
          return (
            <button
              key={b.id}
              onClick={() => {
                navigate('storage', b.id)
                setBucketsOpen(false)
              }}
              className={
                'flex w-full items-center gap-2 rounded-[2.5rem] px-3 py-2 text-left text-[13px] transition-colors motion-reduce:transition-none md:py-1.5 ' +
                (isActive
                  ? 'bg-[var(--brand-soft)] font-medium text-[var(--color-obsidian)]'
                  : 'text-[var(--color-graphite)] hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]')
              }
            >
              <span className="min-w-0 flex-1 truncate font-mono">{b.id}</span>
              {b.public && (
                <span className="rounded-[4px] bg-[var(--brand-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--brand)]">
                  public
                </span>
              )}
            </button>
          )
        })}
        {buckets.length === 0 && <p className="px-3 py-4 text-center text-[13px] text-[var(--color-graphite)]">No buckets yet.</p>}
      </div>
    </>
  )

  return (
    <div className="flex h-full">
      {/* bucket rail (desktop) */}
      <ResizablePanel id="storage-rail" side="left" defaultSize={228} min={184} max={360} className="hidden flex-col border-r border-[var(--color-hairline)] bg-[var(--color-paper)] md:flex">
        <div className="px-4 pb-2 pt-5 text-[16px] leading-[1.35] font-medium text-[var(--color-obsidian)]">
          Storage
        </div>
        {railBody}
      </ResizablePanel>

      {/* bucket drawer (mobile) */}
      {bucketsOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setBucketsOpen(false)} />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-2xl">
            <div className="flex items-center justify-between px-4 pb-1 pt-3.5">
              <span className="text-sm font-semibold text-foreground">Buckets</span>
              <button
                type="button"
                aria-label="Close buckets"
                onClick={() => setBucketsOpen(false)}
                className="flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X size={16} />
              </button>
            </div>
            {railBody}
          </aside>
        </div>
      )}

      {/* main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {active ? (
          <>
            <div className="shrink-0 px-4 pt-4 sm:px-6 sm:pt-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Open buckets"
                  title="Buckets"
                  onClick={() => setBucketsOpen(true)}
                  className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent hover:text-foreground md:hidden"
                >
                  <PanelLeft size={15} />
                </button>
                <h1 className="min-w-0 truncate font-mono text-lg font-semibold text-foreground">{active.id}</h1>
                {active.public && <Badge variant="brand">public</Badge>}
              </div>
              <div className="mt-3">
                <Tabs
                  tabs={[
                    { id: 'files', label: 'Files' },
                    { id: 'settings', label: 'Settings' },
                    { id: 'policies', label: 'Policies' },
                  ]}
                  active={tab}
                  onSelect={setTab}
                />
              </div>
            </div>
            <div className="min-h-0 flex-1">
              {tab === 'files' && <FileBrowser bucket={active} />}
              {tab === 'settings' && <BucketSettings bucket={active} onDelete={() => setDeleting(active)} />}
              {tab === 'policies' && <BucketPolicies bucket={active.id} />}
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-4">
            <div className="w-full max-w-md rounded-lg border border-dashed border-border px-6 py-10 text-center sm:px-16 sm:py-12">
              <FolderPlus size={22} className="mx-auto text-muted-foreground/60" />
              <p className="mt-3 text-sm font-medium text-foreground">Create a file bucket</p>
              <p className="mt-1 text-xs text-muted-foreground/80">Store images, videos, documents, and any other file type.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {buckets.length > 0 && (
                  <Button variant="outline" size="xs" className="md:hidden" onClick={() => setBucketsOpen(true)}>
                    <PanelLeft size={12} /> Browse buckets
                  </Button>
                )}
                <Button size="xs" onClick={() => setCreating(true)}>
                  <Plus size={12} /> New bucket
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {creating && (
        <CreateBucketDialog
          onClose={() => setCreating(false)}
          onDone={async (id) => {
            setCreating(false)
            await load()
            navigate('storage', id, { replace: true })
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          open
          danger
          title={`Delete bucket "${deleting.id}"?`}
          description="The bucket must be empty before it can be deleted."
          confirmLabel="Delete bucket"
          onConfirm={() => void del(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}

function CreateBucketDialog({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => Promise<void> }) {
  const [name, setName] = useState('')
  const [pub, setPub] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    setErr('')
    try {
      await api.createBucket({ id: name, name, public: pub })
      toast.success(`Created bucket ${name}`)
      await onDone(name)
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <Dialog open onClose={onClose} title="New bucket">
      <div className="space-y-3">
        <div>
          <Label>Name — lowercase, no spaces</Label>
          <Input mono value={name} autoFocus placeholder="avatars" onChange={(e) => setName(e.target.value.toLowerCase())} onKeyDown={(e) => e.key === 'Enter' && name && void submit()} />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-foreground/80">
          <Checkbox checked={pub} onChange={setPub} />
          Public bucket — objects readable without auth
        </label>
        {err && <p className="text-xs text-destructive">{err}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={busy || !name}>
            {busy ? 'Creating…' : 'Create bucket'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
