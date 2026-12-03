/**
 * External-Postgres engine: point pwb's REST/Auth/Storage at a Postgres you
 * already run, via `--database-url` / `createBackend({ databaseUrl })`. A thin
 * DbEngine over PgWireClient (TCP + cleartext/md5/SCRAM auth), reusing the same
 * engine machinery as the embedded native engine.
 *
 * The target is treated as shared/pre-existing: bootstrap runs idempotently and
 * never assumes exclusive ownership or an empty database. (TLS/sslmode, realtime
 * CDC, RLS-role provisioning edge cases, and pooling are follow-ups.)
 */
import type { DbEngine } from '../../db/engine.js'
import { PgWireClient, type WireSslOption } from './wire.js'
import { buildWireEngine } from './wire-engine.js'

export interface ParsedConnectionString {
  host: string
  port: number
  user: string
  password?: string
  database: string
  ssl?: WireSslOption
}

function parseSslOption(url: URL): WireSslOption | undefined {
  const sslmode = url.searchParams.get('sslmode')?.toLowerCase()
  const sslParam = url.searchParams.get('ssl')?.toLowerCase()
  if (!sslmode && !sslParam) return undefined
  if (sslmode === 'disable' || sslParam === 'false' || sslParam === '0') return false
  if (sslmode === 'prefer' || sslmode === 'allow') return 'prefer'
  if (sslmode === 'verify-ca' || sslmode === 'verify-full') {
    return { rejectUnauthorized: true, servername: url.hostname || undefined }
  }
  if (sslmode === 'require' || sslmode === 'no-verify' || sslParam === 'true' || sslParam === '1') {
    return { rejectUnauthorized: false, servername: url.hostname || undefined }
  }
  return undefined
}

/** Parse a `postgres://user:pass@host:port/dbname` connection string. */
export function parseConnectionString(raw: string): ParsedConnectionString {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new Error(`invalid database URL: ${raw}`)
  }
  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error(`unsupported database URL scheme "${url.protocol}" (expected postgres:// or postgresql://)`)
  }
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''))
  if (!database) throw new Error(`database URL is missing a database name: ${raw}`)
  const ssl = parseSslOption(url)
  const parsed: ParsedConnectionString = {
    host: url.hostname || '127.0.0.1',
    port: url.port ? parseInt(url.port, 10) : 5432,
    user: url.username ? decodeURIComponent(url.username) : 'postgres',
    password: url.password ? decodeURIComponent(url.password) : undefined,
    database,
  }
  if (ssl !== undefined) parsed.ssl = ssl
  return parsed
}

/** Mask credentials in a Postgres URL before returning or logging it. */
export function maskConnectionString(raw: string): string {
  try {
    const url = new URL(raw.trim())
    if (url.password) url.password = '******'
    return url.toString()
  } catch {
    return '[invalid connection string]'
  }
}

export interface DatabaseConnectionTestResult {
  version: string
  database: string
  user: string
  host: string
  port: number
  ssl: string
  maskedUrl: string
}

/** Verify connectivity and auth against a Postgres connection string without mutating state. */
export async function testDatabaseUrl(raw: string): Promise<DatabaseConnectionTestResult> {
  const conn = parseConnectionString(raw)
  const client = await PgWireClient.connect({
    host: conn.host,
    port: conn.port,
    user: conn.user,
    password: conn.password,
    database: conn.database,
    ssl: conn.ssl,
  })
  try {
    const res = await client.query<{ version: string; database: string; user: string }>(
      `select version() as version, current_database() as database, current_user as "user"`
    )
    const row = res.rows[0]
    return {
      version: (row?.version ?? '').split(' on ')[0] || 'Postgres',
      database: row?.database ?? conn.database,
      user: row?.user ?? conn.user,
      host: conn.host,
      port: conn.port,
      ssl: conn.ssl === false || conn.ssl === undefined ? 'off' : conn.ssl === 'prefer' ? 'prefer' : 'tls',
      maskedUrl: maskConnectionString(raw),
    }
  } finally {
    await client.close().catch(() => {})
  }
}

export interface DatabaseUrlEngineOptions {
  databaseUrl: string
  log?: (msg: string) => void
}

export async function createDatabaseUrlEngine(opts: DatabaseUrlEngineOptions): Promise<DbEngine> {
  const conn = parseConnectionString(opts.databaseUrl)
  opts.log?.(`connecting to external postgres at ${conn.host}:${conn.port}/${conn.database} as ${conn.user}`)
  const connect = () =>
    PgWireClient.connect({
      host: conn.host,
      port: conn.port,
      user: conn.user,
      password: conn.password,
      database: conn.database,
      ssl: conn.ssl,
    })
  return buildWireEngine({ connect })
}
