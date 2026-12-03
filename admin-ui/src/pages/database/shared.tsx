import { RefreshCw, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { SchemaSelect } from '../../components/schema-select'
import { Button } from '../../components/ui'

export { useDbSchema, setDbSchema } from '../../lib/schema'
export { SchemaSelect } from '../../components/schema-select'

/** Standard OpenAI DESIGN.md header for a database catalog page: adaptive monochrome heading and pill search. */
export function CatalogHeader({
  title,
  description,
  search,
  onSearch,
  onRefresh,
  actions,
  schemaPicker,
  filters,
}: {
  title: string
  description: string
  search?: string
  onSearch?: (v: string) => void
  onRefresh?: () => void
  actions?: ReactNode
  schemaPicker?: boolean
  filters?: ReactNode
}) {
  return (
    <div className="border-b border-[var(--color-primary-12)] bg-[var(--color-background)] px-6 pb-5 pt-6 md:px-8 md:pt-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(24px,2.2vw,30px)] leading-[1.2] font-medium tracking-[-0.01em] text-[var(--color-primary-100)]">
            {title}
          </h1>
          <p className="mt-1 text-[14px] leading-[1.55] text-[var(--color-primary-60)]">{description}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pt-1">
          {onRefresh && (
            <Button variant="outline" size="iconXs" title="Refresh" onClick={onRefresh}>
              <RefreshCw size={14} strokeWidth={1.75} />
            </Button>
          )}
          {actions}
        </div>
      </div>
      {(onSearch || schemaPicker || filters) && (
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {schemaPicker && <SchemaSelect />}
          {onSearch && (
            <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
              <Search size={14} strokeWidth={1.75} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-primary-60)]" />
              <input
                value={search}
                onChange={(e) => onSearch(e.target.value)}
                placeholder="Search…"
                className="h-9 w-full rounded-full border border-[var(--color-primary-12)] bg-[var(--color-primary-4)] pl-9 pr-4 text-[13.5px] text-[var(--color-primary-100)] placeholder:text-[var(--color-primary-44)] focus:border-[var(--color-primary-44)] focus:outline-none"
              />
            </div>
          )}
          {filters}
        </div>
      )}
    </div>
  )
}

export const quoteIdent = (s: string) => '"' + s.replace(/"/g, '""') + '"'
export const quoteLit = (s: string) => "'" + s.replace(/'/g, "''") + "'"
