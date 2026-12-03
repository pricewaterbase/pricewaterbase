import { Copy, Download, Eye, FileCode, Files, MoreVertical, Pencil, Plus, Search, ShieldCheck, Table2, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type TableInfo } from '../../api'
import {
  Button,
  Empty,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
  ResizablePanel,
  toast,
} from '../../components/ui'
import { SchemaSelect } from '../../components/schema-select'
import { copyText } from '../../lib/clipboard'
import { downloadFile, toCsv } from '../../lib/export'
import { fetchTableDdl } from './definition-view'
import { DeleteTableDialog, DuplicateTableDialog, NewTableDialog, RenameTableDialog } from './table-actions'

/** Which table-action dialog is currently open, if any. */
type DialogState = { kind: 'new' } | { kind: 'rename' | 'duplicate' | 'delete'; table: string } | null

/**
 * Left sidebar showing a searchable list of tables with per-table actions and RLS status.
 *
 * @param tables - The tables to list.
 * @param active - The currently selected table name.
 * @param onSelect - Selects a table by name.
 * @param onTablesChanged - Reloads the tables after a create/rename/duplicate/delete.
 * @param onOpenPolicies - Opens the RLS policies view for a table.
 * @param refreshKey - Any changing value forces an RLS-badge refetch (e.g. when RLS is toggled elsewhere).
 * @returns The table list sidebar.
 */
export function TableList({
  tables,
  schema,
  managed,
  active,
  onSelect,
  onTablesChanged,
  onOpenPolicies,
  refreshKey,
  mobileOpen = false,
  onMobileClose,
}: {
  tables: TableInfo[]
  schema: string
  /** managed schemas are read-only in the editor: no DDL, no RLS nagging */
  managed?: boolean
  active: string | null
  onSelect: (name: string) => void
  onTablesChanged: () => Promise<void>
  onOpenPolicies: (table: string) => void
  refreshKey?: unknown
  mobileOpen?: boolean
  onMobileClose?: () => void
}) {
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState<DialogState>(null)
  /** name → true when the relation is effectively unrestricted: a table with RLS
   *  off, or a view WITHOUT security_invoker (runs as owner, bypassing RLS). */
  const [unrestricted, setUnrestricted] = useState<Record<string, boolean>>({})

  useEffect(() => {
    let cancelled = false
    api
      .sql(
        `select c.relname as name, c.relkind = 'v' as is_view, c.relrowsecurity as rls,
                coalesce('security_invoker=true' = any(c.reloptions) or 'security_invoker=on' = any(c.reloptions), false) as invoker
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = '${schema.replace(/'/g, "''")}' and c.relkind in ('r','v')`
      )
      .then((res) => {
        if (cancelled || !res.ok || !res.rows) return
        const map: Record<string, boolean> = {}
        for (const r of res.rows as { name: string; is_view: boolean; rls: boolean; invoker: boolean }[]) {
          map[r.name] = r.is_view ? !r.invoker : !r.rls
        }
        setUnrestricted(map)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [tables, schema, refreshKey])

  async function copySchema(table: string) {
    try {
      const ddl = await fetchTableDdl(schema, table)
      await copyText(ddl, `${table} schema`)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  async function exportTable(table: string, fmt: 'csv' | 'json') {
    try {
      const { rows, total } = await api.rows(table, { limit: 10000, offset: 0, schema })
      if (fmt === 'json') downloadFile(`${table}.json`, 'application/json', JSON.stringify(rows, null, 2))
      else {
        const cols = rows[0] ? Object.keys(rows[0]) : []
        downloadFile(`${table}.csv`, 'text/csv', toCsv(cols, rows))
      }
      if (total > rows.length) toast(`Exported the first ${rows.length.toLocaleString()} of ${total.toLocaleString()} rows`)
      else toast.success(`Exported ${rows.length.toLocaleString()} rows`)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  const filtered = tables.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()))

  const listBody = (
    <>
      <div className="flex items-center justify-between px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-[var(--color-primary-60)]">
        <span className="tabular-nums">
          Tables · <span className="text-[var(--color-primary-100)]">{tables.length}</span>
        </span>
        {onMobileClose && (
          <button
            type="button"
            aria-label="Close tables"
            onClick={onMobileClose}
            className="rounded-full p-1 text-[var(--color-primary-60)] hover:bg-[var(--color-primary-12)] hover:text-[var(--color-primary-100)] md:hidden"
          >
            <X size={15} strokeWidth={1.75} />
          </button>
        )}
      </div>

      <div className="space-y-2 px-3 pb-3">
        <SchemaSelect className="w-full" />
        {!managed && (
          <Button variant="default" size="xs" className="w-full" onClick={() => setDialog({ kind: 'new' })}>
            <Plus size={13} strokeWidth={1.75} /> New table
          </Button>
        )}
        <div className="relative">
          <Search size={13} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-graphite)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tables…"
            className="h-8 w-full rounded-full border border-[var(--color-hairline)] bg-[var(--color-whisper)] pl-8 pr-3 text-[12.5px] text-[var(--color-obsidian)] placeholder:text-[var(--color-smoke)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-0.5 overflow-auto px-3 pb-3">
        {filtered.map((t) => {
          const unres = !managed && unrestricted[t.name] === true
          const isActive = active === t.name
          return (
            <div
              key={t.name}
              className={
                'group flex w-full items-center gap-1.5 rounded-[2.5rem] pl-3 pr-1.5 text-left text-[13px] transition-colors motion-reduce:transition-none ' +
                (isActive
                  ? 'bg-[var(--brand-soft)] font-medium text-[var(--color-obsidian)]'
                  : 'text-[var(--color-graphite)] hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]')
              }
            >
              <button
                className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left sm:py-1.5"
                onClick={() => {
                  onSelect(t.name)
                  onMobileClose?.()
                }}
              >
                {t.isView ? (
                  <span title="View (read-only)">
                    <Eye size={13} strokeWidth={1.75} className={'shrink-0 ' + (isActive ? 'text-[var(--brand)]' : 'text-[var(--color-graphite)]')} />
                  </span>
                ) : (
                  <Table2 size={13} strokeWidth={1.75} className={'shrink-0 ' + (isActive ? 'text-[var(--brand)]' : 'text-[var(--color-graphite)]')} />
                )}
                <span className="truncate font-mono">{t.name}</span>
                {unres && (
                  <span
                    className="shrink-0 rounded-[4px] border border-[#b51c04]/30 bg-[#b51c04]/10 px-1.5 py-px text-[9px] font-medium tracking-wide text-[#b51c04] dark:border-[#f87171]/35 dark:bg-[#f87171]/12 dark:text-[#f87171]"
                    title={
                      t.isView
                        ? 'View runs with the owner’s permissions (no security_invoker) — RLS on the underlying tables is bypassed'
                        : 'RLS is disabled — all rows are exposed to every role'
                    }
                  >
                    UNRESTRICTED
                  </span>
                )}
              </button>
              <span className="shrink-0 font-mono text-[11px] text-[var(--color-primary-60)] tabular-nums sm:group-hover:hidden">
                {t.rowCount}
              </span>

              <Menu>
                <MenuTrigger asChild>
                  <button
                    className="flex shrink-0 rounded-full p-1 text-[var(--color-primary-60)] hover:bg-[var(--color-primary-12)] hover:text-[var(--color-primary-100)] sm:hidden sm:group-hover:flex data-[state=open]:flex data-[state=open]:bg-[var(--color-primary-12)] data-[state=open]:text-[var(--color-primary-100)]"
                    title="Table actions"
                  >
                    <MoreVertical size={13} strokeWidth={1.75} />
                  </button>
                </MenuTrigger>
                <MenuContent align="start">
                  <MenuItem onSelect={() => void copyText(t.name, `"${t.name}"`)}>
                    <Copy size={13} /> Copy name
                  </MenuItem>
                  {!t.isView && (
                    <MenuItem onSelect={() => void copySchema(t.name)}>
                      <FileCode size={13} /> Copy table schema
                    </MenuItem>
                  )}
                  <MenuSeparator />
                  {!t.isView && !managed && (
                    <>
                      <MenuItem onSelect={() => setDialog({ kind: 'rename', table: t.name })}>
                        <Pencil size={13} /> Rename table
                      </MenuItem>
                      <MenuItem onSelect={() => setDialog({ kind: 'duplicate', table: t.name })}>
                        <Files size={13} /> Duplicate table
                      </MenuItem>
                      <MenuItem onSelect={() => onOpenPolicies(t.name)}>
                        <ShieldCheck size={13} /> View policies
                      </MenuItem>
                    </>
                  )}
                  <MenuSub>
                    <MenuSubTrigger>
                      <Download size={13} /> Export data
                    </MenuSubTrigger>
                    <MenuSubContent>
                      <MenuItem onSelect={() => void exportTable(t.name, 'csv')}>Export as CSV</MenuItem>
                      <MenuItem onSelect={() => void exportTable(t.name, 'json')}>Export as JSON</MenuItem>
                    </MenuSubContent>
                  </MenuSub>
                  {!t.isView && !managed && (
                    <>
                      <MenuSeparator />
                      <MenuItem danger onSelect={() => setDialog({ kind: 'delete', table: t.name })}>
                        <Trash2 size={13} /> Delete table
                      </MenuItem>
                    </>
                  )}
                </MenuContent>
              </Menu>
            </div>
          )
        })}
        {filtered.length === 0 && <Empty>{tables.length === 0 ? 'No tables yet — create one.' : 'No match.'}</Empty>}
      </div>
    </>
  )

  return (
    <>
      <ResizablePanel
        id="table-editor-rail"
        side="left"
        defaultSize={240}
        min={200}
        max={420}
        className="hidden flex-col border-r border-border bg-card md:flex"
      >
        {listBody}
      </ResizablePanel>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Tables">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-[1px]" onClick={onMobileClose} />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-2xl">
            {listBody}
          </aside>
        </div>
      )}

      {dialog?.kind === 'new' && (
        <NewTableDialog
          schema={schema}
          onClose={() => setDialog(null)}
          onDone={async (name) => {
            await onTablesChanged()
            if (name) {
              onSelect(name)
              onMobileClose?.()
            }
          }}
        />
      )}
      {dialog?.kind === 'rename' && (
        <RenameTableDialog
          table={dialog.table}
          schema={schema}
          onClose={() => setDialog(null)}
          onDone={async (newName) => {
            await onTablesChanged()
            onSelect(newName)
          }}
        />
      )}
      {dialog?.kind === 'duplicate' && (
        <DuplicateTableDialog
          table={dialog.table}
          schema={schema}
          onClose={() => setDialog(null)}
          onDone={async (newName) => {
            await onTablesChanged()
            onSelect(newName)
          }}
        />
      )}
      {dialog?.kind === 'delete' && (
        <DeleteTableDialog table={dialog.table} schema={schema} onClose={() => setDialog(null)} onDone={onTablesChanged} />
      )}
    </>
  )
}
