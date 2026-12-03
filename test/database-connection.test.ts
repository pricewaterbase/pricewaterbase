import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createBackend, derivePgPassword, type PwbBackend } from '../src/index.js'
import { startPgServer, type RunningPgServer } from '../src/node/pg-server.js'
import { PgWireClient } from '../src/node/native/wire.js'
import { maskConnectionString, parseConnectionString } from '../src/node/native/database-url.js'
import { TEST_MIGRATION, TEST_SEED } from './helpers.js'

let backend: PwbBackend
let pgServer: RunningPgServer

const req = (path: string, key: string, init: RequestInit = {}) =>
  backend.fetch(
    new Request(`http://localhost:54321${path}`, {
      ...init,
      headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    })
  )

beforeAll(async () => {
  backend = await createBackend({
    migrations: [{ name: '20240101000000_test_schema', sql: TEST_MIGRATION }],
    seedSql: TEST_SEED,
  })
  const password = await derivePgPassword(backend.jwtSecret)
  pgServer = await startPgServer(backend.db, {
    port: 0,
    host: '127.0.0.1',
    password,
    altPassword: backend.serviceRoleKey,
  })
  Object.assign(backend.pgConnection, {
    enabled: true,
    engine: 'wasm',
    host: pgServer.host,
    port: pgServer.port,
    database: pgServer.database,
    user: pgServer.user,
    password: pgServer.password,
    connectionString: pgServer.connectionString,
    sslmode: 'disable' as const,
  })
})

afterAll(async () => {
  await pgServer?.close()
  await backend?.close()
})

describe('direct Postgres TCP server and connection URL', () => {
  it('accepts external Postgres wire connections using the generated connection string', async () => {
    const conn = parseConnectionString(pgServer.connectionString)
    const client = await PgWireClient.connect(conn)
    try {
      const simple = await client.exec(`select 1 as num, current_database() as db`)
      expect(simple[0].rows[0]).toEqual({ num: 1, db: 'postgres' })

      const inserted = await client.query<{ id: number; title: string }>(
        `insert into posts (title, published) values ($1, $2) returning id, title`,
        ['from-external-pg', true]
      )
      expect(inserted.rows[0].title).toBe('from-external-pg')

      // Verify the row written over the Postgres TCP URL is immediately visible via PostgREST
      const restRes = await req('/rest/v1/posts?title=eq.from-external-pg&select=title,published', backend.serviceRoleKey)
      expect(restRes.status).toBe(200)
      const restRows = (await restRes.json()) as { title: string; published: boolean }[]
      expect(restRows).toEqual([{ title: 'from-external-pg', published: true }])
    } finally {
      await client.close()
    }
  })

  it('rejects connections with an invalid password', async () => {
    const conn = parseConnectionString(pgServer.connectionString)
    await expect(PgWireClient.connect({ ...conn, password: 'wrong-password' })).rejects.toThrow(/password authentication failed/)
  })

  it('exposes connection info via /admin/v1/database-connection for service_role only', async () => {
    const anonRes = await req('/admin/v1/database-connection', backend.anonKey)
    expect(anonRes.status).toBe(403)

    const adminRes = await req('/admin/v1/database-connection', backend.serviceRoleKey)
    expect(adminRes.status).toBe(200)
    const body = (await adminRes.json()) as {
      enabled: boolean
      host: string
      port: number
      database: string
      user: string
      password: string
      connectionString: string
      version: string
    }
    expect(body.enabled).toBe(true)
    expect(body.port).toBe(pgServer.port)
    expect(body.user).toBe('postgres')
    expect(body.database).toBe('postgres')
    expect(body.connectionString).toBe(pgServer.connectionString)
    expect(body.password).toBe(pgServer.password)
    expect(body.version.toLowerCase()).toContain('postgresql')
  })

  it('parses SSL modes and masks passwords cleanly', () => {
    expect(parseConnectionString('postgresql://user:pass@db.host:5432/mydb')).toEqual({
      host: 'db.host',
      port: 5432,
      user: 'user',
      password: 'pass',
      database: 'mydb',
    })
    expect(parseConnectionString('postgres://u:p@db.host:5432/mydb?sslmode=require').ssl).toEqual({
      rejectUnauthorized: false,
      servername: 'db.host',
    })
    const masked = maskConnectionString('postgresql://alice:super-secret@db.example.com:5432/app?sslmode=require')
    expect(masked).not.toContain('super-secret')
    expect(masked).toContain('******')
  })
})
