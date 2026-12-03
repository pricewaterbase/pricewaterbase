import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createBackend, type PwbBackend } from '../src/index.js'

let backend: PwbBackend

const jsonReq = (path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) =>
  backend.fetch(
    new Request(`http://localhost:54321${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  )

beforeAll(async () => {
  backend = await createBackend()
})

afterAll(async () => {
  await backend.close()
})

describe('studio auth', () => {
  it('starts uninitialized on first launch', async () => {
    const res = await jsonReq('/admin/v1/studio-auth/status')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ initialized: false })
  })

  it('rejects passwords shorter than 4 characters during setup', async () => {
    const res = await jsonReq('/admin/v1/studio-auth/setup', 'POST', {
      username: 'admin',
      password: '123',
    })
    expect(res.status).toBe(400)
    const status = await jsonReq('/admin/v1/studio-auth/status')
    expect(await status.json()).toEqual({ initialized: false })
  })

  it('creates the first studio user, blocks second setup, and authenticates login + admin APIs', async () => {
    const setupRes = await jsonReq('/admin/v1/studio-auth/setup', 'POST', {
      username: 'admin',
      password: 'abcd',
    })
    expect(setupRes.status).toBe(201)
    const setupBody = (await setupRes.json()) as { token: string; username: string }
    expect(setupBody.username).toBe('admin')
    expect(typeof setupBody.token).toBe('string')
    expect(setupBody.token.length).toBeGreaterThan(20)

    const statusRes = await jsonReq('/admin/v1/studio-auth/status')
    expect(await statusRes.json()).toEqual({ initialized: true })

    const secondSetup = await jsonReq('/admin/v1/studio-auth/setup', 'POST', {
      username: 'other',
      password: 'password123',
    })
    expect(secondSetup.status).toBe(409)

    const badLogin = await jsonReq('/admin/v1/studio-auth/login', 'POST', {
      username: 'admin',
      password: 'wrong',
    })
    expect(badLogin.status).toBe(401)

    const loginRes = await jsonReq('/admin/v1/studio-auth/login', 'POST', {
      username: 'ADMIN',
      password: 'abcd',
    })
    expect(loginRes.status).toBe(200)
    const setCookie = loginRes.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain('pwb_studio_session=')
    const cookiePair = setCookie.split(';')[0]
    const loginBody = (await loginRes.json()) as { token: string; username: string }
    expect(loginBody.username).toBe('admin')
    expect(typeof loginBody.token).toBe('string')

    const sessionRes = await jsonReq('/admin/v1/studio-auth/session', 'GET', undefined, {
      cookie: cookiePair,
    })
    expect(sessionRes.status).toBe(200)
    expect(await sessionRes.json()).toEqual({
      authenticated: true,
      token: loginBody.token,
      username: 'admin',
    })

    const statsRes = await jsonReq('/admin/v1/stats', 'GET', undefined, {
      apikey: loginBody.token,
      authorization: `Bearer ${loginBody.token}`,
    })
    expect(statsRes.status).toBe(200)

    const cookieStatsRes = await jsonReq('/admin/v1/stats', 'GET', undefined, {
      cookie: cookiePair,
    })
    expect(cookieStatsRes.status).toBe(200)

    const authUsersRes = await jsonReq('/auth/v1/admin/users', 'GET', undefined, {
      cookie: cookiePair,
    })
    expect(authUsersRes.status).toBe(200)

    const keysRes = await jsonReq('/admin/v1/keys', 'GET', undefined, {
      apikey: loginBody.token,
      authorization: `Bearer ${loginBody.token}`,
    })
    expect(keysRes.status).toBe(200)
    const keysBody = (await keysRes.json()) as { anonKey: string; serviceRoleKey?: string }
    expect(keysBody.anonKey).toBe(backend.anonKey)
    expect(keysBody.serviceRoleKey).toBe(backend.serviceRoleKey)

    const logoutRes = await jsonReq('/admin/v1/studio-auth/logout', 'POST')
    expect(logoutRes.status).toBe(200)
    expect(logoutRes.headers.get('set-cookie')).toContain('Max-Age=0')
  })

  it('redirects HTML GET / to /_/ without leaking keys', async () => {
    const res = await backend.fetch(
      new Request('http://localhost:54321/', {
        headers: { accept: 'text/html,application/xhtml+xml' },
      })
    )
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe('/_/')
  })
})
