import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createBackend, type PwbBackend } from '../src/index.js'
import { TEST_MIGRATION, TEST_SEED } from './helpers.js'

let backend: PwbBackend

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
})

afterAll(async () => {
  await backend.close()
})

describe('admin assistant', () => {
  it('rejects non-service_role access', async () => {
    const res = await req('/admin/v1/assistant/chat', backend.anonKey, {
      method: 'POST',
      body: JSON.stringify({ messages: [{ role: 'user', text: 'hello' }], mode: 'ask' }),
    })
    expect(res.status).toBe(403)
  })

  it('persists and clears the Gemini API key in assistant settings', async () => {
    const saved = process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY
    try {
      const initial = await req('/admin/v1/assistant/settings', backend.serviceRoleKey)
      expect(initial.status).toBe(200)
      expect(await initial.json()).toEqual({ configured: false, maskedKey: '', source: 'none' })

      const putRes = await req('/admin/v1/assistant/settings', backend.serviceRoleKey, {
        method: 'PUT',
        body: JSON.stringify({ geminiApiKey: 'AIzaSyTestKey1234' }),
      })
      expect(putRes.status).toBe(200)
      expect(await putRes.json()).toEqual({
        configured: true,
        maskedKey: 'AIza••••••••1234',
        source: 'settings',
      })

      const clearRes = await req('/admin/v1/assistant/settings', backend.serviceRoleKey, {
        method: 'PUT',
        body: JSON.stringify({ geminiApiKey: '' }),
      })
      expect(clearRes.status).toBe(200)
      expect(await clearRes.json()).toEqual({ configured: false, maskedKey: '', source: 'none' })
    } finally {
      if (saved !== undefined) process.env.GEMINI_API_KEY = saved
    }
  })

  it('validates missing GEMINI_API_KEY and empty payloads', async () => {
    const saved = process.env.GEMINI_API_KEY
    delete process.env.GEMINI_API_KEY
    try {
      const noKey = await req('/admin/v1/assistant/chat', backend.serviceRoleKey, {
        method: 'POST',
        body: JSON.stringify({ messages: [{ role: 'user', text: 'hello' }], mode: 'ask' }),
      })
      expect(noKey.status).toBe(503)
      const body = (await noKey.json()) as { error: string }
      expect(body.error).toContain('Gemini API key is missing')
    } finally {
      if (saved !== undefined) process.env.GEMINI_API_KEY = saved
    }

    process.env.GEMINI_API_KEY = 'test-key-not-called'
    try {
      const empty = await req('/admin/v1/assistant/chat', backend.serviceRoleKey, {
        method: 'POST',
        body: JSON.stringify({ messages: [], mode: 'ask' }),
      })
      expect(empty.status).toBe(400)
    } finally {
      if (saved === undefined) delete process.env.GEMINI_API_KEY
      else process.env.GEMINI_API_KEY = saved
    }
  })
})
