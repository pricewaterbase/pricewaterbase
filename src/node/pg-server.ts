/**
 * Built-in PostgreSQL v3 TCP wire-protocol server for pwb.
 *
 * Exposes this pwb instance's own Postgres database over TCP so external
 * applications (psql, Drizzle, Prisma, node-postgres, postgres.js, GUIs) can
 * connect directly via `postgresql://postgres:<password>@<host>:<port>/postgres`.
 *
 * - On PGlite (WASM): forwards raw v3 wire messages to PGlite's `execWire`.
 * - On Native Postgres: authenticates TCP clients, then bridges to the local
 *   Unix domain socket (`rawSocketPath`).
 * - On pg-mem (subset): handles simple and extended query messages via `DbEngine`.
 */
import { createConnection, createServer, type Server, type Socket } from 'node:net'
import { timingSafeEqual } from 'node:crypto'
import type { Database } from '../db/database.js'
import type { DbEngine, EngineResults } from '../db/engine.js'

export interface PgServerOptions {
  /** TCP port to bind (defaults to 54322; pass 0 for ephemeral). */
  port?: number
  /** Host/interface to bind (defaults to 127.0.0.1). */
  host?: string
  /** Primary password accepted for user `postgres`. */
  password: string
  /** Optional secondary accepted credential (e.g. service_role JWT). */
  altPassword?: string
  /** Optional logger callback. */
  log?: (msg: string) => void
}

export interface RunningPgServer {
  server: Server
  host: string
  port: number
  user: string
  database: string
  password: string
  connectionString: string
  close: () => Promise<void>
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8')
  const bb = Buffer.from(b, 'utf8')
  if (ab.length !== bb.length) return false
  return timingSafeEqual(ab, bb)
}

function pgMsg(type: number, payload: Buffer): Buffer {
  const out = Buffer.allocUnsafe(5 + payload.length)
  out[0] = type
  out.writeInt32BE(4 + payload.length, 1)
  payload.copy(out, 5)
  return out
}

function int32(n: number): Buffer {
  const b = Buffer.allocUnsafe(4)
  b.writeInt32BE(n, 0)
  return b
}

function int16(n: number): Buffer {
  const b = Buffer.allocUnsafe(2)
  b.writeInt16BE(n, 0)
  return b
}

function cstr(s: string): Buffer {
  return Buffer.from(s + '\0', 'utf8')
}

function authOk(): Buffer {
  return pgMsg(0x52, int32(0))
}

function authCleartext(): Buffer {
  return pgMsg(0x52, int32(3))
}

function paramStatus(name: string, value: string): Buffer {
  return pgMsg(0x53, Buffer.concat([cstr(name), cstr(value)]))
}

function backendKeyData(pid: number, secret: number): Buffer {
  return pgMsg(0x4b, Buffer.concat([int32(pid), int32(secret)]))
}

function readyForQuery(status: 'I' | 'T' | 'E' = 'I'): Buffer {
  return pgMsg(0x5a, Buffer.from(status, 'ascii'))
}

function errorResponse(message: string, code = 'XX000', severity = 'ERROR'): Buffer {
  const parts = [
    Buffer.from('S', 'ascii'),
    cstr(severity),
    Buffer.from('V', 'ascii'),
    cstr(severity),
    Buffer.from('C', 'ascii'),
    cstr(code),
    Buffer.from('M', 'ascii'),
    cstr(message),
    Buffer.from([0]),
  ]
  return pgMsg(0x45, Buffer.concat(parts))
}

function parseStartupParams(payload: Buffer): Record<string, string> {
  const params: Record<string, string> = {}
  let off = 0
  while (off < payload.length) {
    const keyEnd = payload.indexOf(0, off)
    if (keyEnd <= off) break
    const key = payload.toString('utf8', off, keyEnd)
    off = keyEnd + 1
    const valEnd = payload.indexOf(0, off)
    if (valEnd < 0) break
    params[key] = payload.toString('utf8', off, valEnd)
    off = valEnd + 1
  }
  return params
}

function startupBanner(version = '17.4'): Buffer {
  return Buffer.concat([
    authOk(),
    paramStatus('server_version', version),
    paramStatus('server_encoding', 'UTF8'),
    paramStatus('client_encoding', 'UTF8'),
    paramStatus('DateStyle', 'ISO, MDY'),
    paramStatus('integer_datetimes', 'on'),
    paramStatus('standard_conforming_strings', 'on'),
    paramStatus('TimeZone', 'UTC'),
    backendKeyData(process.pid & 0x7fffffff, 1),
    readyForQuery('I'),
  ])
}

/** Infer Postgres type OID for a JS value when serving fallback DbEngine queries. */
function inferOid(val: unknown): number {
  if (typeof val === 'boolean') return 16 // bool
  if (typeof val === 'number') return Number.isInteger(val) ? 23 : 701 // int4 / float8
  if (val instanceof Date) return 1184 // timestamptz
  if (val !== null && typeof val === 'object') return 3802 // jsonb
  return 25 // text
}

function encodeWireValue(val: unknown): Buffer {
  if (val === null || val === undefined) return int32(-1)
  let str: string
  if (typeof val === 'boolean') str = val ? 't' : 'f'
  else if (val instanceof Date) str = val.toISOString()
  else if (typeof val === 'object') str = JSON.stringify(val)
  else str = String(val)
  const b = Buffer.from(str, 'utf8')
  return Buffer.concat([int32(b.length), b])
}

function encodeResults(results: EngineResults[]): Buffer {
  const chunks: Buffer[] = []
  for (const res of results) {
    const rows = res.rows ?? []
    const cols = rows.length > 0 ? Object.keys(rows[0] as Record<string, unknown>) : []
    if (cols.length > 0) {
      const colBufs: Buffer[] = [int16(cols.length)]
      for (const col of cols) {
        const sample = rows.find((r) => (r as Record<string, unknown>)[col] != null)?.[col]
        const oid = inferOid(sample)
        colBufs.push(cstr(col), int32(0), int16(0), int32(oid), int16(-1), int32(-1), int16(0))
      }
      chunks.push(pgMsg(0x54, Buffer.concat(colBufs)))
      for (const row of rows) {
        const vals = cols.map((c) => encodeWireValue((row as Record<string, unknown>)[c]))
        chunks.push(pgMsg(0x44, Buffer.concat([int16(cols.length), ...vals])))
      }
      chunks.push(pgMsg(0x43, cstr(`SELECT ${rows.length}`)))
    } else if (typeof res.affectedRows === 'number') {
      chunks.push(pgMsg(0x43, cstr(`OK ${res.affectedRows}`)))
    } else {
      chunks.push(pgMsg(0x43, cstr('OK')))
    }
  }
  return Buffer.concat(chunks)
}

/**
 * Start a PostgreSQL v3 TCP wire server backed by `db` (supporting PGlite's
 * native `execWire`, native Postgres Unix socket bridging, and fallback
 * `DbEngine` execution).
 */
export async function startPgServer(db: Database, opts: PgServerOptions): Promise<RunningPgServer> {
  const host = opts.host ?? '127.0.0.1'
  const requestedPort = opts.port ?? 54322
  const sockets = new Set<Socket>()

  const checkPassword = (candidate: string): boolean => {
    if (safeEqual(candidate, opts.password)) return true
    if (opts.altPassword && safeEqual(candidate, opts.altPassword)) return true
    return false
  }

  const server = createServer((client) => {
    sockets.add(client)
    client.on('close', () => sockets.delete(client))
    client.on('error', () => {
      client.destroy()
    })

    let phase: 'startup' | 'auth' | 'ready' | 'bridged' = 'startup'
    let buf = Buffer.alloc(0)
    let startupUser = 'postgres'
    let startupDb = 'postgres'
    let unixSock: Socket | null = null
    let processing: Promise<void> = Promise.resolve()

    // Fallback extended-query state (used only when neither execWire nor rawSocketPath exists)
    const statements = new Map<string, string>()
    const portals = new Map<string, { sql: string; params: unknown[] }>()
    let pendingExtended: Buffer[] = []

    const closeAll = () => {
      unixSock?.destroy()
      client.end()
    }
    client.once('close', () => {
      unixSock?.destroy()
    })

    const bridgeToNative = (socketPath: string) => {
      phase = 'bridged'
      const upstream = createConnection(socketPath)
      unixSock = upstream
      let upstreamReady = false
      let upBuf = Buffer.alloc(0)

      upstream.once('connect', () => {
        const params = `user\0postgres\0database\0postgres\0client_encoding\0UTF8\0\0`
        const body = Buffer.from(params, 'utf8')
        const startup = Buffer.alloc(8 + body.length)
        startup.writeInt32BE(8 + body.length, 0)
        startup.writeInt32BE(196608, 4)
        body.copy(startup, 8)
        upstream.write(startup)
      })

      upstream.on('data', (chunk: Buffer) => {
        if (upstreamReady) {
          client.write(chunk)
          return
        }
        upBuf = Buffer.concat([upBuf, chunk])
        while (upBuf.length >= 5) {
          const type = upBuf[0]
          const len = upBuf.readInt32BE(1)
          if (upBuf.length < 1 + len) break
          const frame = upBuf.subarray(0, 1 + len)
          upBuf = upBuf.subarray(1 + len)
          client.write(frame)
          if (type === 0x5a) {
            upstreamReady = true
            if (upBuf.length > 0) client.write(upBuf)
            upBuf = Buffer.alloc(0)
            if (buf.length > 0) {
              upstream.write(buf)
              buf = Buffer.alloc(0)
            }
            break
          }
        }
      })

      upstream.on('error', (err) => {
        if (!upstreamReady) {
          client.write(errorResponse(err.message))
        }
        client.destroy()
      })
      upstream.on('close', () => client.end())
    }

    const handleFallbackFrame = async (type: number, payload: Buffer, engine: DbEngine): Promise<void> => {
      if (type === 0x51) {
        // Query ('Q')
        const sql = payload.toString('utf8', 0, Math.max(0, payload.length - 1))
        if (!sql.trim()) {
          client.write(Buffer.concat([pgMsg(0x49, Buffer.alloc(0)), readyForQuery('I')]))
          return
        }
        try {
          const results = engine.execMany ? await engine.execMany(sql) : [await engine.query(sql)]
          client.write(Buffer.concat([encodeResults(results), readyForQuery('I')]))
        } catch (err) {
          const pg = err as { message?: string; code?: string }
          client.write(Buffer.concat([errorResponse(pg.message ?? String(err), pg.code ?? '42000'), readyForQuery('I')]))
        }
        return
      }
      if (type === 0x50) {
        // Parse ('P')
        const nameEnd = payload.indexOf(0, 0)
        const name = payload.toString('utf8', 0, nameEnd)
        const sqlEnd = payload.indexOf(0, nameEnd + 1)
        const sql = payload.toString('utf8', nameEnd + 1, sqlEnd)
        statements.set(name, sql)
        client.write(pgMsg(0x31, Buffer.alloc(0))) // ParseComplete
        return
      }
      if (type === 0x42) {
        // Bind ('B')
        const portalEnd = payload.indexOf(0, 0)
        const portal = payload.toString('utf8', 0, portalEnd)
        const stmtEnd = payload.indexOf(0, portalEnd + 1)
        const stmt = payload.toString('utf8', portalEnd + 1, stmtEnd)
        let off = stmtEnd + 1
        const fmtCount = payload.readInt16BE(off)
        off += 2 + fmtCount * 2
        const paramCount = payload.readInt16BE(off)
        off += 2
        const params: unknown[] = []
        for (let i = 0; i < paramCount; i++) {
          const plen = payload.readInt32BE(off)
          off += 4
          if (plen < 0) params.push(null)
          else {
            params.push(payload.toString('utf8', off, off + plen))
            off += plen
          }
        }
        portals.set(portal, { sql: statements.get(stmt) ?? '', params })
        client.write(pgMsg(0x32, Buffer.alloc(0))) // BindComplete
        return
      }
      if (type === 0x44) {
        // Describe ('D') -> NoData ('n') so Execute emits RowDescription+DataRow
        client.write(pgMsg(0x6e, Buffer.alloc(0)))
        return
      }
      if (type === 0x45) {
        // Execute ('E')
        const portalEnd = payload.indexOf(0, 0)
        const portal = payload.toString('utf8', 0, portalEnd)
        const p = portals.get(portal)
        if (!p || !p.sql.trim()) {
          client.write(pgMsg(0x49, Buffer.alloc(0)))
          return
        }
        try {
          const res = await engine.query(p.sql, p.params)
          client.write(encodeResults([res]))
        } catch (err) {
          const pg = err as { message?: string; code?: string }
          client.write(errorResponse(pg.message ?? String(err), pg.code ?? '42000'))
        }
        return
      }
      if (type === 0x43) {
        // Close ('C')
        client.write(pgMsg(0x33, Buffer.alloc(0)))
        return
      }
      if (type === 0x53) {
        // Sync ('S')
        client.write(readyForQuery('I'))
      }
    }

    const drainMessages = async () => {
      const engine = db.engine
      for (;;) {
        if (phase === 'bridged') {
          if (buf.length > 0 && unixSock) {
            unixSock.write(buf)
            buf = Buffer.alloc(0)
          }
          return
        }

        if (phase === 'startup') {
          if (buf.length < 8) return
          const len = buf.readInt32BE(0)
          if (len < 8 || len > 65536) {
            client.destroy()
            return
          }
          if (buf.length < len) return
          const packet = buf.subarray(0, len)
          buf = buf.subarray(len)
          const code = packet.readInt32BE(4)

          if (code === 80877103) {
            // SSLRequest -> decline TLS so clients proceed with cleartext TCP
            client.write(Buffer.from('N', 'ascii'))
            continue
          }
          if (code === 80877102) {
            // CancelRequest
            client.end()
            return
          }
          if (code !== 196608) {
            client.write(errorResponse(`unsupported startup protocol ${code}`, '0A000', 'FATAL'))
            client.end()
            return
          }

          const params = parseStartupParams(packet.subarray(8))
          startupUser = params.user || 'postgres'
          startupDb = params.database || 'postgres'
          phase = 'auth'
          client.write(authCleartext())
          continue
        }

        if (phase === 'auth') {
          if (buf.length < 5) return
          const type = buf[0]
          const len = buf.readInt32BE(1)
          if (buf.length < 1 + len) return
          const payload = buf.subarray(5, 1 + len)
          buf = buf.subarray(1 + len)

          if (type !== 0x70) {
            client.write(errorResponse('expected password authentication message', '28P01', 'FATAL'))
            client.end()
            return
          }
          const supplied = payload.toString('utf8', 0, Math.max(0, payload.length - 1))
          if (startupUser !== 'postgres' || !checkPassword(supplied)) {
            client.write(errorResponse(`password authentication failed for user "${startupUser}"`, '28P01', 'FATAL'))
            client.end()
            return
          }
          if (startupDb !== 'postgres') {
            client.write(errorResponse(`database "${startupDb}" does not exist (use "postgres")`, '3D000', 'FATAL'))
            client.end()
            return
          }

          if (engine.rawSocketPath) {
            bridgeToNative(engine.rawSocketPath)
            return
          }

          phase = 'ready'
          client.write(startupBanner('17.4'))
          continue
        }

        // phase === 'ready'
        if (buf.length < 5) return
        const type = buf[0]
        const len = buf.readInt32BE(1)
        if (buf.length < 1 + len) return
        const frame = Buffer.from(buf.subarray(0, 1 + len))
        buf = buf.subarray(1 + len)

        if (type === 0x58) {
          // Terminate ('X')
          closeAll()
          return
        }

        if (engine.execWire) {
          // Batch extended-query frames (Parse/Bind/Describe/Execute/Close) up to Sync/Flush/Query
          // so pipelined queries run atomically inside PGlite's query mutex.
          const isBoundary = type === 0x51 || type === 0x53 || type === 0x48 || type === 0x63 || type === 0x66 || type === 0x64
          pendingExtended.push(frame)
          if (!isBoundary && buf.length >= 5) continue
          const batch = pendingExtended.length === 1 ? pendingExtended[0] : Buffer.concat(pendingExtended)
          pendingExtended = []
          try {
            const reply = await engine.execWire(batch)
            if (reply.length > 0 && !client.destroyed) client.write(reply)
          } catch (err) {
            opts.log?.(`[pg-wire] ${err instanceof Error ? err.message : String(err)}`)
            if (!client.destroyed) {
              client.write(Buffer.concat([errorResponse(err instanceof Error ? err.message : String(err)), readyForQuery('I')]))
            }
          }
          continue
        }

        await handleFallbackFrame(type, frame.subarray(5), engine)
      }
    }

    client.on('data', (chunk: Buffer) => {
      if (phase === 'bridged' && unixSock) {
        unixSock.write(chunk)
        return
      }
      buf = Buffer.concat([buf, chunk])
      processing = processing.then(drainMessages).catch(() => {
        client.destroy()
      })
    })
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(requestedPort, host, () => resolve())
  })

  const addr = server.address()
  const port = typeof addr === 'object' && addr ? addr.port : requestedPort
  const displayHost = host === '0.0.0.0' || host === '::' ? '127.0.0.1' : host
  const connectionString = `postgresql://postgres:${encodeURIComponent(opts.password)}@${displayHost}:${port}/postgres`

  return {
    server,
    host,
    port,
    user: 'postgres',
    database: 'postgres',
    password: opts.password,
    connectionString,
    close: () =>
      new Promise<void>((resolve, reject) => {
        for (const s of sockets) s.destroy()
        server.close((err) => (err ? reject(err) : resolve()))
      }),
  }
}
