/**
 * Studio authentication (/admin/v1/studio-auth/*): first-run admin account
 * setup (username + password, min 4 chars) and username/password sign-in
 * issuing short-lived service_role session JWTs.
 */
import type { Database } from '../db/database.js'
import { hashPassword, verifyPassword } from '../auth/password.js'
import { signJwt, verifyJwt } from '../jwt.js'

const STUDIO_TOKEN_TTL_SECONDS = 60 * 60 * 12 // 12 hours
const LOGIN_WINDOW_MS = 60_000
const LOGIN_MAX_ATTEMPTS = 10
export const STUDIO_COOKIE_NAME = 'pwb_studio_session'

// Precomputed PBKDF2 hash used to equalize timing when a login username does not exist.
const DUMMY_HASH =
  'pbkdf2$100000$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000'

export function readStudioCookie(req: Request): string | null {
  const raw = req.headers.get('cookie')
  if (!raw) return null
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    if (part.slice(0, idx).trim() === STUDIO_COOKIE_NAME) {
      const val = part.slice(idx + 1).trim()
      return val ? decodeURIComponent(val) : null
    }
  }
  return null
}

function isHttpsRequest(req: Request): boolean {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase()
  if (proto === 'https') return true
  return req.url.startsWith('https://')
}

function sessionCookieHeader(req: Request, token: string, maxAge = STUDIO_TOKEN_TTL_SECONDS): string {
  const https = isHttpsRequest(req)
  const sameSite = https ? 'SameSite=None; Secure' : 'SameSite=Lax'
  return `${STUDIO_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; ${sameSite}; Max-Age=${maxAge}`
}

function json(status: number, body: unknown, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extraHeaders },
  })
}

export class StudioAuth {
  private ensured = false
  private attempts = new Map<string, number[]>()

  constructor(
    private db: Database,
    private jwtSecret: string
  ) {}

  private async ensureTable(): Promise<void> {
    if (this.ensured) return
    await this.db.exec(`
      create table if not exists auth.studio_users (
        id uuid primary key default gen_random_uuid(),
        username text unique not null,
        password_hash text not null,
        created_at timestamptz default now()
      );
    `)
    this.ensured = true
  }

  private clientKey(req: Request): string {
    return req.headers.get('x-pwb-remote-addr') ?? 'local'
  }

  private isRateLimited(ip: string): boolean {
    const now = Date.now()
    const list = (this.attempts.get(ip) ?? []).filter((t) => now - t < LOGIN_WINDOW_MS)
    if (list.length === 0) {
      this.attempts.delete(ip)
      return false
    }
    this.attempts.set(ip, list)
    return list.length >= LOGIN_MAX_ATTEMPTS
  }

  private recordFailure(ip: string): void {
    const now = Date.now()
    const list = (this.attempts.get(ip) ?? []).filter((t) => now - t < LOGIN_WINDOW_MS)
    list.push(now)
    this.attempts.set(ip, list)
  }

  private clearFailures(ip: string): void {
    this.attempts.delete(ip)
  }

  async handle(req: Request, url: URL): Promise<Response> {
    const sub = url.pathname.replace(/^\/admin\/v1\/studio-auth\/?/, '')
    const method = req.method.toUpperCase()

    await this.ensureTable()

    if (sub === 'status' && method === 'GET') {
      const res = await this.db.query<{ n: number }>('select count(*)::int as n from auth.studio_users')
      return json(200, { initialized: (res.rows[0]?.n ?? 0) > 0 })
    }

    if (sub === 'session' && method === 'GET') {
      const token = readStudioCookie(req)
      if (!token) return json(200, { authenticated: false })
      const claims = await verifyJwt(token, this.jwtSecret)
      if (!claims || claims.role !== 'service_role') {
        return json(200, { authenticated: false })
      }
      return json(200, {
        authenticated: true,
        token,
        username: typeof claims.sub === 'string' ? claims.sub : 'admin',
      })
    }

    if (sub === 'logout' && method === 'POST') {
      return json(200, { ok: true }, { 'set-cookie': sessionCookieHeader(req, '', 0) })
    }

    if (sub === 'setup' && method === 'POST') {
      const body = (await req.json().catch(() => null)) as { username?: unknown; password?: unknown } | null
      const rawUser = body?.username
      const rawPass = body?.password

      if (typeof rawUser !== 'string' || typeof rawPass !== 'string') {
        return json(400, { error: 'Username and password are required.' })
      }
      const username = rawUser.trim()
      if (username.length < 1 || username.length > 64) {
        return json(400, { error: 'Username must be between 1 and 64 characters.' })
      }
      if (rawPass.length < 4 || rawPass.length > 256) {
        return json(400, { error: 'Password must be at least 4 characters.' })
      }

      const passwordHash = await hashPassword(rawPass)

      const created = await this.db.engine.transaction(async (tx) => {
        const count = await tx.query<{ n: number }>('select count(*)::int as n from auth.studio_users')
        if ((count.rows[0]?.n ?? 0) > 0) return null
        const inserted = await tx.query<{ id: string; username: string }>(
          'insert into auth.studio_users (username, password_hash) values ($1, $2) returning id, username',
          [username, passwordHash]
        )
        return inserted.rows[0] ?? null
      })

      if (!created) {
        return json(409, { error: 'Administrator account already exists. Please sign in.' })
      }

      const now = Math.floor(Date.now() / 1000)
      const token = await signJwt(
        { role: 'service_role', iss: 'pwb-studio', sub: created.username, iat: now, exp: now + STUDIO_TOKEN_TTL_SECONDS },
        this.jwtSecret
      )
      return json(201, { token, username: created.username }, { 'set-cookie': sessionCookieHeader(req, token) })
    }

    if (sub === 'login' && method === 'POST') {
      const ip = this.clientKey(req)
      if (this.isRateLimited(ip)) {
        return json(429, { error: 'Too many login attempts. Please wait a minute and try again.' })
      }

      const body = (await req.json().catch(() => null)) as { username?: unknown; password?: unknown } | null
      const rawUser = body?.username
      const rawPass = body?.password

      if (typeof rawUser !== 'string' || typeof rawPass !== 'string' || !rawUser.trim() || !rawPass) {
        return json(400, { error: 'Username and password are required.' })
      }
      const username = rawUser.trim()

      const res = await this.db.query<{ id: string; username: string; password_hash: string }>(
        'select id, username, password_hash from auth.studio_users where lower(username) = lower($1) limit 1',
        [username]
      )
      const user = res.rows[0]
      const valid = await verifyPassword(rawPass, user?.password_hash ?? DUMMY_HASH)
      if (!user || !valid) {
        this.recordFailure(ip)
        return json(401, { error: 'Invalid username or password.' })
      }

      this.clearFailures(ip)
      const now = Math.floor(Date.now() / 1000)
      const token = await signJwt(
        { role: 'service_role', iss: 'pwb-studio', sub: user.username, iat: now, exp: now + STUDIO_TOKEN_TTL_SECONDS },
        this.jwtSecret
      )
      return json(200, { token, username: user.username }, { 'set-cookie': sessionCookieHeader(req, token) })
    }

    return json(404, { error: `unknown studio-auth endpoint: ${sub}` })
  }
}
