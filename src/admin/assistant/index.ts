/**
 * Server-side AI Assistant endpoint (/admin/v1/assistant/chat) powered by
 * @google/genai using `gemini-flash-lite-latest`.
 *
 * Streams Server-Sent Events (SSE) with live tool invocations, artifact updates,
 * and model text deltas, giving the Studio Assistant real read & write control
 * over Postgres, RLS policies, Auth settings/users, Storage, Edge secrets,
 * Cron jobs, pgmq queues, and Logs.
 */
import { GoogleGenAI, ThinkingLevel, Type, type Content, type FunctionDeclaration, type Part } from '@google/genai'
import { applyAuthSettingsPatch, saveAuthSettings, type AuthSettings } from '../../auth/settings.js'
import { hashPassword } from '../../auth/password.js'
import { quoteIdent, type Database } from '../../db/database.js'
import type { EngineResults } from '../../db/engine.js'
import { splitStatements } from '../../db/split-statements.js'
import type { LogBuffer } from '../../log-buffer.js'
import type { StorageQuotaStatus } from '../../storage/handler.js'
import type { RequestContext } from '../../types.js'
import { redactSettings } from '../api.js'

const ASSISTANT_MODEL = 'gemini-4-hydrogen'
const ASSISTANT_CONFIG_KEY = 'assistant_settings'
const MAX_TOOL_TURNS = 12
const BUILTIN_SECRETS = new Set(['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'])
const VALID_IDENT = /^[a-z_][a-z0-9_-]{0,62}$/i

function maskApiKey(key: string): string {
  const trimmed = key.trim()
  if (!trimmed) return ''
  if (trimmed.length <= 8) return '••••••••'
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`
}

async function getStoredAssistantApiKey(db: Database): Promise<string> {
  try {
    const res = await db.query<{ value: unknown }>(
      `select value from auth.config where key = $1`,
      [ASSISTANT_CONFIG_KEY]
    )
    const val = res.rows[0]?.value
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const raw = (val as { geminiApiKey?: unknown }).geminiApiKey
      if (typeof raw === 'string') return raw.trim()
    }
  } catch {
    // Ignore if auth.config is not yet initialized
  }
  return ''
}

async function saveStoredAssistantApiKey(db: Database, apiKey: string): Promise<void> {
  const trimmed = apiKey.trim()
  if (!trimmed) {
    await db.query(`delete from auth.config where key = $1`, [ASSISTANT_CONFIG_KEY])
    return
  }
  await db.query(
    `insert into auth.config (key, value, updated_at) values ($1, $2::jsonb, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [ASSISTANT_CONFIG_KEY, JSON.stringify({ geminiApiKey: trimmed })]
  )
}

async function resolveAssistantApiKey(db?: Database): Promise<{ apiKey: string; source: 'settings' | 'env' | 'none' }> {
  if (db) {
    const stored = await getStoredAssistantApiKey(db)
    if (stored) return { apiKey: stored, source: 'settings' }
  }
  const envKey = typeof process !== 'undefined' ? process.env?.GEMINI_API_KEY?.trim() : undefined
  if (envKey) return { apiKey: envKey, source: 'env' }
  return { apiKey: '', source: 'none' }
}

export async function handleGetAssistantSettings(db: Database): Promise<Response> {
  const { apiKey, source } = await resolveAssistantApiKey(db)
  return jsonResponse(200, {
    configured: Boolean(apiKey),
    maskedKey: maskApiKey(apiKey),
    source,
  })
}

export async function handlePutAssistantSettings(req: Request, db: Database): Promise<Response> {
  const body = (await req.json().catch(() => null)) as { geminiApiKey?: unknown } | null
  if (!body || typeof body !== 'object' || typeof body.geminiApiKey !== 'string') {
    return jsonResponse(400, { error: 'geminiApiKey string is required' })
  }
  await saveStoredAssistantApiKey(db, body.geminiApiKey)
  return handleGetAssistantSettings(db)
}

export interface AssistantInfo {
  edgeFunctions: string[]
  oauthProviders: string[]
  inbox: boolean
  sms?: { custom: boolean; apiUrl?: string }
  webhooks: unknown[]
  authSettings?: AuthSettings
  authSettingsBaseline?: AuthSettings
  functionEnv?: Record<string, string>
  storage?: {
    quotaStatus(): Promise<StorageQuotaStatus>
    setQuota(bytes: number | null): Promise<void>
  }
  authHandler?: { handle(req: Request, ctx: RequestContext, url: URL): Promise<Response> }
  storageHandler?: { handle(req: Request, ctx: RequestContext, url: URL): Promise<Response> }
}

export interface AssistantDeps {
  db: Database
  logs?: LogBuffer
  auth?: { anonKey: string; serviceRoleKey?: string; jwtSecret: string }
  info?: AssistantInfo
}

interface IncomingMessage {
  role: 'user' | 'assistant'
  text: string
  attachments?: { kind: string; label: string; schema?: string }[]
}

interface ActiveArtifact {
  id: string
  title: string
  kind: 'document' | 'sql' | 'json'
  content: string
  subtitle?: string
}

interface AssistantRequestBody {
  messages?: IncomingMessage[]
  mode?: 'ask' | 'manage'
  activeArtifact?: ActiveArtifact | null
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

function quoteLit(s: string): string {
  return `'${s.replace(/'/g, "''")}'`
}

async function secretDigests(env: Record<string, string>): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const [name, value] of Object.entries(env)) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
    out[name] = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  return out
}

const READ_TOOLS: FunctionDeclaration[] = [
  {
    name: 'get_project_overview',
    description:
      'Get a complete overview of the PWB instance: database size, Postgres version, table/user/bucket/migration counts, schemas, loaded edge functions, OAuth providers, webhooks, and storage quota.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeLogs: {
          type: Type.BOOLEAN,
          description: 'If true, also include the last 20 server logs.',
        },
      },
    },
  },
  {
    name: 'list_tables',
    description:
      'List all tables and views in a Postgres schema with columns, data types, nullability, defaults, primary keys, foreign keys, row counts, and whether RLS is enabled.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        schema: {
          type: Type.STRING,
          description: 'Schema name, defaults to "public".',
        },
      },
    },
  },
  {
    name: 'list_policies',
    description: 'List Row Level Security (RLS) policies defined in a schema.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        schema: {
          type: Type.STRING,
          description: 'Schema name, defaults to "public". Use "storage" for storage.objects policies.',
        },
      },
    },
  },
  {
    name: 'list_functions_and_triggers',
    description: 'List SQL functions and triggers in a schema.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        schema: {
          type: Type.STRING,
          description: 'Schema name, defaults to "public".',
        },
      },
    },
  },
  {
    name: 'list_migrations',
    description: 'List applied migrations from supabase_migrations.schema_migrations and any startup migration failure.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: {
          type: Type.INTEGER,
          description: 'Max number of migrations to return (defaults to 50).',
        },
      },
    },
  },
  {
    name: 'run_read_sql',
    description:
      'Execute a read-only SQL query (SELECT, WITH, SHOW, EXPLAIN, VALUES, TABLE) to inspect data or catalog tables.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Read-only SQL statement.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_auth_config',
    description: 'Inspect current GoTrue authentication settings, signup toggles, OTP settings, and configured OAuth providers.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        detail: {
          type: Type.STRING,
          description: 'Optional detail level ("summary" or "full").',
        },
      },
    },
  },
  {
    name: 'list_users',
    description: 'List users from auth.users with id, email, phone, confirmation state, and metadata.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        search: {
          type: Type.STRING,
          description: 'Optional case-insensitive filter on email, phone, or id.',
        },
        limit: {
          type: Type.INTEGER,
          description: 'Maximum rows to return (default 50, max 200).',
        },
      },
    },
  },
  {
    name: 'list_storage',
    description: 'List storage buckets, storage quota usage, and optionally objects inside a bucket.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        bucketId: {
          type: Type.STRING,
          description: 'Optional bucket ID to list objects inside that bucket.',
        },
      },
    },
  },
  {
    name: 'list_edge_functions',
    description: 'List loaded Edge Functions and configured runtime secret names with SHA-256 digests (plaintext values are never exposed).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeBuiltins: {
          type: Type.BOOLEAN,
          description: 'Whether to include built-in SUPABASE_* env names.',
        },
      },
    },
  },
  {
    name: 'list_automations',
    description: 'List pg_cron scheduled jobs, recent cron runs, pgmq message queues with depths, and configured database webhooks.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeRuns: {
          type: Type.BOOLEAN,
          description: 'Include recent cron job run details (default true).',
        },
      },
    },
  },
  {
    name: 'get_recent_logs',
    description: 'Read recent server request and runtime logs.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        level: {
          type: Type.STRING,
          description: 'Optional filter: "info", "warn", or "error".',
        },
        limit: {
          type: Type.INTEGER,
          description: 'Number of log entries to return (default 30, max 200).',
        },
      },
    },
  },
  {
    name: 'upsert_artifact',
    description:
      'Create or update an artifact document, SQL script, or JSON specification displayed in the Studio side Artifact Panel. Use this whenever producing structured docs, migration SQL, schema plans, audit reports, or configurations.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        id: {
          type: Type.STRING,
          description: 'Optional existing artifact ID to update as a new version. Omit to create a new artifact.',
        },
        title: {
          type: Type.STRING,
          description: 'Concise title for the artifact.',
        },
        kind: {
          type: Type.STRING,
          description: 'One of "document" (Markdown), "sql" (SQL script/migration), or "json" (JSON data/config).',
        },
        subtitle: {
          type: Type.STRING,
          description: 'Short label such as "SQL Migration · 3 tables" or "Security Audit".',
        },
        content: {
          type: Type.STRING,
          description: 'Full content of the artifact.',
        },
      },
      required: ['title', 'kind', 'content'],
    },
  },
]

const WRITE_TOOLS: FunctionDeclaration[] = [
  {
    name: 'execute_sql',
    description:
      'Execute SQL DDL or DML statements (CREATE TABLE, ALTER TABLE, CREATE INDEX, CREATE FUNCTION, CREATE TRIGGER, INSERT, UPDATE, DELETE, GRANT, etc.) on the Postgres database. Supports multi-statement scripts.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'SQL query or multi-statement script to execute.',
        },
        description: {
          type: Type.STRING,
          description: 'Short human-readable summary of what this SQL does.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'create_rls_policy',
    description: 'Create an RLS policy on a table, optionally enabling Row Level Security on that table first.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        schema: { type: Type.STRING, description: 'Schema name (defaults to "public").' },
        table: { type: Type.STRING, description: 'Table name.' },
        name: { type: Type.STRING, description: 'Policy name.' },
        command: { type: Type.STRING, description: 'ALL | SELECT | INSERT | UPDATE | DELETE (defaults to ALL).' },
        behavior: { type: Type.STRING, description: 'PERMISSIVE | RESTRICTIVE (defaults to PERMISSIVE).' },
        roles: { type: Type.STRING, description: 'Comma-separated roles, e.g. "authenticated", "anon", or "public".' },
        using: { type: Type.STRING, description: 'SQL boolean expression for USING clause.' },
        check: { type: Type.STRING, description: 'SQL boolean expression for WITH CHECK clause.' },
        enableRls: { type: Type.BOOLEAN, description: 'If true, runs ALTER TABLE ... ENABLE ROW LEVEL SECURITY before creating policy.' },
      },
      required: ['table', 'name'],
    },
  },
  {
    name: 'drop_rls_policy',
    description: 'Drop an RLS policy from a table.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        schema: { type: Type.STRING, description: 'Schema name (defaults to "public").' },
        table: { type: Type.STRING, description: 'Table name.' },
        name: { type: Type.STRING, description: 'Policy name.' },
      },
      required: ['table', 'name'],
    },
  },
  {
    name: 'update_auth_config',
    description: 'Update live GoTrue authentication settings and persist them.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        disableSignup: { type: Type.BOOLEAN, description: 'Disable new email/password signups.' },
        anonymousUsers: { type: Type.BOOLEAN, description: 'Allow anonymous sign-ins.' },
        autoconfirm: { type: Type.BOOLEAN, description: 'Automatically confirm new email signups.' },
        minPasswordLength: { type: Type.INTEGER, description: 'Minimum password length (4-72).' },
        manualLinking: { type: Type.BOOLEAN, description: 'Enable manual identity linking.' },
        otpLength: { type: Type.INTEGER, description: 'Email OTP code digits (6-10).' },
        otpExpirySeconds: { type: Type.INTEGER, description: 'Email OTP lifetime in seconds.' },
        maxEmailFrequencySeconds: { type: Type.INTEGER, description: 'Minimum seconds between auth emails per recipient (0-3600).' },
        secureEmailChange: { type: Type.BOOLEAN, description: 'Require confirmation from both old and new email.' },
        phoneEnabled: { type: Type.BOOLEAN, description: 'Enable phone/SMS auth.' },
        smsAutoconfirm: { type: Type.BOOLEAN, description: 'Auto-confirm phone signups.' },
        disabledProviders: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'List of configured OAuth provider IDs to disable.',
        },
      },
    },
  },
  {
    name: 'create_user',
    description: 'Create a new user in auth.users with email and/or phone and optional password and metadata.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        email: { type: Type.STRING, description: 'User email address.' },
        phone: { type: Type.STRING, description: 'User E.164 phone number.' },
        password: { type: Type.STRING, description: 'Optional plaintext password.' },
        emailConfirm: { type: Type.BOOLEAN, description: 'Confirm email immediately (default true).' },
        phoneConfirm: { type: Type.BOOLEAN, description: 'Confirm phone immediately (default true).' },
        userMetadataJson: { type: Type.STRING, description: 'Optional JSON string for raw_user_meta_data.' },
        appMetadataJson: { type: Type.STRING, description: 'Optional JSON string for raw_app_meta_data.' },
      },
    },
  },
  {
    name: 'update_user',
    description: 'Update an existing auth user (email, password, confirmation, metadata).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        userId: { type: Type.STRING, description: 'UUID of the user to update.' },
        email: { type: Type.STRING, description: 'New email address.' },
        password: { type: Type.STRING, description: 'New password.' },
        emailConfirm: { type: Type.BOOLEAN, description: 'Set email as confirmed.' },
        userMetadataJson: { type: Type.STRING, description: 'JSON string for user_metadata.' },
        appMetadataJson: { type: Type.STRING, description: 'JSON string for app_metadata.' },
      },
      required: ['userId'],
    },
  },
  {
    name: 'delete_user',
    description: 'Delete an auth user by UUID.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        userId: { type: Type.STRING, description: 'UUID of the user to delete.' },
      },
      required: ['userId'],
    },
  },
  {
    name: 'create_bucket',
    description: 'Create a new Storage bucket.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        id: { type: Type.STRING, description: 'Bucket id and name (e.g. "avatars", "uploads").' },
        public: { type: Type.BOOLEAN, description: 'Whether objects in the bucket are publicly readable (default false).' },
        fileSizeLimitBytes: { type: Type.INTEGER, description: 'Optional max file size in bytes.' },
        allowedMimeTypes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Optional list of allowed MIME types, e.g. ["image/png", "image/jpeg"].',
        },
      },
      required: ['id'],
    },
  },
  {
    name: 'delete_bucket',
    description: 'Delete an empty Storage bucket by ID.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        id: { type: Type.STRING, description: 'Bucket ID.' },
      },
      required: ['id'],
    },
  },
  {
    name: 'set_storage_quota',
    description: 'Set or clear the project-wide Storage quota in bytes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        quotaBytes: { type: Type.INTEGER, description: 'Non-negative integer byte limit.' },
        unlimited: { type: Type.BOOLEAN, description: 'Set to true to remove the storage quota.' },
      },
    },
  },
  {
    name: 'set_edge_secret',
    description: 'Set or update a custom runtime Edge Function secret (available via Deno.env.get).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Environment variable name (letters, digits, underscores).' },
        value: { type: Type.STRING, description: 'Secret value.' },
      },
      required: ['name', 'value'],
    },
  },
  {
    name: 'delete_edge_secret',
    description: 'Delete a custom runtime Edge Function secret.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Secret name to delete.' },
      },
      required: ['name'],
    },
  },
  {
    name: 'schedule_cron_job',
    description: 'Schedule a recurring SQL command using pg_cron (cron.schedule).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Unique job name.' },
        schedule: { type: Type.STRING, description: '5-field UTC cron expression (e.g. "*/5 * * * *") or "N seconds".' },
        command: { type: Type.STRING, description: 'SQL command to run on schedule.' },
      },
      required: ['name', 'schedule', 'command'],
    },
  },
  {
    name: 'unschedule_cron_job',
    description: 'Unschedule a pg_cron job by job name or numeric jobid.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        nameOrId: { type: Type.STRING, description: 'Job name or numeric ID.' },
      },
      required: ['nameOrId'],
    },
  },
  {
    name: 'manage_queue',
    description: 'Create a pgmq message queue, send a JSON message to a queue, or purge a queue.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: { type: Type.STRING, description: 'One of "create", "send", or "purge".' },
        queueName: { type: Type.STRING, description: 'Queue name (letters, digits, underscores, hyphens).' },
        messageJson: { type: Type.STRING, description: 'JSON payload string when action is "send".' },
      },
      required: ['action', 'queueName'],
    },
  },
]

const READ_ONLY_SQL_RE = /^\s*(select|with|show|explain|values|table)\b/i

function buildSystemInstruction(mode: 'ask' | 'manage', activeArtifact: ActiveArtifact | null | undefined): string {
  const modeNote =
    mode === 'manage'
      ? 'Current mode: MANAGE (full read + write access). You CAN directly create/alter tables, execute SQL, create/drop RLS policies, manage users and auth config, create/delete storage buckets, set storage quotas, manage edge function secrets, and configure cron jobs and pgmq queues.'
      : 'Current mode: ASK (read-only & drafting). You MUST NOT mutate live database state, auth settings, storage, or secrets. Inspect freely with read tools and draft SQL/documents/configs into the Artifact Panel using `upsert_artifact`.'

  const artifactNote = activeArtifact
    ? `\nCurrently open artifact in user's side panel:\n- id: ${activeArtifact.id}\n- title: ${activeArtifact.title}\n- kind: ${activeArtifact.kind}\nIf the user asks to revise or extend this document/script, pass its \`id\` to \`upsert_artifact\`.`
    : ''

  return `You are the PWB Studio AI Assistant — an expert Postgres, Supabase, and backend infrastructure engineer embedded directly inside PWB Studio.

PWB runs a self-hosted, single-process Supabase-compatible backend stack:
- Embedded PostgreSQL database (PGlite/WASM or native Postgres, plus optional direct PostgreSQL TCP endpoint) with schemas such as public, auth, storage, realtime, vault, cron, pgmq, net, supabase_migrations, and internal pwb
- PostgREST-compatible /rest/v1 Data API with Row Level Security (auth.uid(), auth.jwt(), auth.role())
- GoTrue-compatible /auth/v1 authentication, email/phone OTP, OAuth providers, and user management (auth.users, auth.config)
- /storage/v1 object storage buckets, signed URLs, quotas, and S3-compatible endpoint (/storage/v1/s3)
- Realtime WebSockets (/realtime/v1) for Postgres CDC (postgres_changes), Broadcast, and Presence
- In-process Deno Edge Functions (/functions/v1/*) and runtime secrets
- Scheduled jobs (pg_cron via cron.schedule / cron.unschedule), message queues (pgmq via pgmq.create / pgmq.send), async HTTP (net.http_*), Encrypted Vault (vault.secrets), and database webhooks
- PWB Studio (/_/) dashboard covering Overview, Table & SQL Editors, Database & Roles, Auth, Storage, Edge Functions, Automations, Realtime Inspector, Logs, and Settings

${modeNote}${artifactNote}

Operating guidelines:
1. Respond in the same language the user writes in (e.g., Polish if the user writes in Polish, English if in English).
2. Inspect the real database/project state before making assumptions or destructive edits.
3. Prefer safe, idiomatic Postgres: include primary keys, timestamps, foreign keys, indexes on foreign keys, and enable RLS with clear policies on public tables when designing schemas.
4. When generating substantial SQL migrations, schema architectures, security audit reports, or configuration plans, call \`upsert_artifact\` so the user gets a clean, copyable, versioned artifact in the side panel, and summarize what you did in chat.
5. REQUIRED COMMUNICATION PATTERN FOR TOOLS:
   - BEFORE calling any tool(s), ALWAYS write a short, descriptive message directly to the user (1–2 natural sentences in the user's language) explaining specifically what you are doing right now, which tables/settings/operations you are about to inspect or modify, and what you will do next with the result. Never emit a tool call silently without writing this explanation first.
   - AFTER the tool(s) complete, ALWAYS write a clear follow-up message explaining what was found or accomplished, and any next steps.
6. Be concise, accurate, and transparent about every action executed.`
}

async function streamPreToolNarration(
  ai: GoogleGenAI,
  contents: Content[],
  functionCalls: { name?: string; args?: Record<string, unknown> }[],
  mode: 'ask' | 'manage',
  activeArtifact: ActiveArtifact | null | undefined,
  signal: AbortSignal,
  send: (payload: Record<string, unknown>) => void
): Promise<string> {
  const pendingSummary = JSON.stringify(
    functionCalls.map((fc) => ({ name: fc.name ?? 'unknown', args: fc.args ?? {} })),
    null,
    2
  )
  const narrationInstruction = `${buildSystemInstruction(mode, activeArtifact)}

IMMEDIATE TASK (PRE-TOOL STATUS MESSAGE):
You are about to execute the following tool call(s) on behalf of the user:
${pendingSummary}

Write a short, natural, descriptive message directly to the user (1–2 sentences in the exact language the user wrote in) explaining:
- What you are doing right now (referencing the concrete table, query, setting, or resource from the arguments), and
- What you are about to do next once this step finishes.
Do NOT output raw JSON, markdown headings, or tool-call syntax — write only natural conversational prose.`

  let text = ''
  try {
    const streamResp = await ai.models.generateContentStream({
      model: ASSISTANT_MODEL,
      contents,
      config: {
        systemInstruction: narrationInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
    for await (const chunk of streamResp) {
      if (signal.aborted) break
      const parts = chunk.candidates?.[0]?.content?.parts
      if (parts && parts.length > 0) {
        for (const part of parts) {
          if (typeof part.text === 'string' && part.text.length > 0 && !part.thought) {
            text += part.text
            send({ type: 'text_delta', delta: part.text })
          }
        }
      } else if (typeof chunk.text === 'string' && chunk.text.length > 0) {
        text += chunk.text
        send({ type: 'text_delta', delta: chunk.text })
      }
    }
  } catch {
    // Do not block tool execution if narration fails transiently
  }
  return text
}

async function streamPostToolSummary(
  ai: GoogleGenAI,
  contents: Content[],
  mode: 'ask' | 'manage',
  activeArtifact: ActiveArtifact | null | undefined,
  signal: AbortSignal,
  send: (payload: Record<string, unknown>) => void
): Promise<void> {
  const summaryInstruction = `${buildSystemInstruction(mode, activeArtifact)}

IMMEDIATE TASK (POST-TOOL SUMMARY):
Based on the tool results in the conversation above, write a clear, descriptive follow-up message directly to the user (in the exact language the user wrote in) summarizing what was executed, what was found or changed, and any recommended next steps.`

  try {
    const streamResp = await ai.models.generateContentStream({
      model: ASSISTANT_MODEL,
      contents,
      config: {
        systemInstruction: summaryInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
    for await (const chunk of streamResp) {
      if (signal.aborted) break
      const parts = chunk.candidates?.[0]?.content?.parts
      if (parts && parts.length > 0) {
        for (const part of parts) {
          if (typeof part.text === 'string' && part.text.length > 0 && !part.thought) {
            send({ type: 'text_delta', delta: part.text })
          }
        }
      } else if (typeof chunk.text === 'string' && chunk.text.length > 0) {
        send({ type: 'text_delta', delta: chunk.text })
      }
    }
  } catch {
    // Ignore transient post-summary errors
  }
}

function targetForCall(name: string, args: Record<string, unknown>): string {
  switch (name) {
    case 'list_tables':
    case 'list_policies':
    case 'list_functions_and_triggers':
      return String(args.schema ?? 'public')
    case 'run_read_sql':
    case 'execute_sql': {
      const q = String(args.description ?? args.query ?? '').replace(/\s+/g, ' ').trim()
      return q.length > 64 ? q.slice(0, 61) + '…' : q
    }
    case 'create_rls_policy':
    case 'drop_rls_policy':
      return `${String(args.schema ?? 'public')}.${String(args.table ?? '')} (${String(args.name ?? '')})`
    case 'create_user':
      return String(args.email ?? args.phone ?? 'user')
    case 'update_user':
    case 'delete_user':
      return String(args.userId ?? '')
    case 'create_bucket':
    case 'delete_bucket':
      return String(args.id ?? '')
    case 'list_storage':
      return String(args.bucketId ?? 'all buckets')
    case 'set_edge_secret':
    case 'delete_edge_secret':
      return String(args.name ?? '')
    case 'schedule_cron_job':
      return `${String(args.name ?? '')} (${String(args.schedule ?? '')})`
    case 'unschedule_cron_job':
      return String(args.nameOrId ?? '')
    case 'manage_queue':
      return `${String(args.action ?? '')}:${String(args.queueName ?? '')}`
    case 'upsert_artifact':
      return String(args.title ?? 'artifact')
    default:
      return name
  }
}

async function runTool(
  name: string,
  args: Record<string, unknown>,
  mode: 'ask' | 'manage',
  deps: AssistantDeps,
  emitArtifact: (a: ActiveArtifact & { updatedAt: string }) => void
): Promise<unknown> {
  const writeToolNames = new Set(WRITE_TOOLS.map((t) => t.name))
  if (mode !== 'manage' && writeToolNames.has(name)) {
    return { error: `Tool "${name}" is disabled in Ask (read-only) mode. Switch composer mode to Manage to apply changes.` }
  }

  const { db, logs, info } = deps

  switch (name) {
    case 'get_project_overview': {
      const one = async (sql: string) => (await db.query<{ n: number }>(sql)).rows[0]?.n ?? 0
      const [users, buckets, objects, migrations, tables, size, schemasRes] = await Promise.all([
        one(`select count(*)::int as n from auth.users`),
        one(`select count(*)::int as n from storage.buckets`),
        one(`select count(*)::int as n from storage.objects`),
        one(`select count(*)::int as n from supabase_migrations.schema_migrations`),
        one(`select count(*)::int as n from information_schema.tables where table_schema='public' and table_type='BASE TABLE'`),
        db.query<{ s: string; v: string }>(`select pg_size_pretty(pg_database_size(current_database())) as s, version() as v`),
        db.query<{ name: string }>(
          `select schema_name as name from information_schema.schemata where schema_name not in ('pg_catalog','information_schema','pg_toast') order by schema_name`
        ),
      ])
      const quota = info?.storage ? await info.storage.quotaStatus().catch(() => null) : null
      return {
        stats: {
          users,
          buckets,
          objects,
          migrations,
          publicTables: tables,
          dbSize: size.rows[0]?.s ?? '?',
          postgresVersion: (size.rows[0]?.v ?? '').split(' on ')[0],
        },
        schemas: schemasRes.rows.map((r) => r.name),
        edgeFunctions: info?.edgeFunctions ?? [],
        oauthProviders: info?.oauthProviders ?? [],
        webhooksCount: info?.webhooks?.length ?? 0,
        authSettings: info?.authSettings ? redactSettings(info.authSettings) : null,
        storageQuota: quota,
        recentLogs: args.includeLogs ? (logs?.list() ?? []).slice(-20) : undefined,
      }
    }

    case 'list_tables': {
      const schema = String(args.schema || 'public')
      db.invalidateSchemaCache()
      const schemaInfo = await db.getSchemaInfo(schema)
      let views = new Set<string>()
      try {
        const vr = await db.query<{ table_name: string }>(
          `select table_name from information_schema.views where table_schema = $1`,
          [schema]
        )
        views = new Set(vr.rows.map((v) => v.table_name))
      } catch {
        // ignore
      }
      let rlsMap = new Map<string, boolean>()
      try {
        const rr = await db.query<{ relname: string; rls: boolean }>(
          `select c.relname, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = $1 and c.relkind = 'r'`,
          [schema]
        )
        rlsMap = new Map(rr.rows.map((r) => [r.relname, r.rls]))
      } catch {
        // ignore
      }
      const tables = []
      for (const t of schemaInfo.tables.values()) {
        let rowCount = 0
        try {
          const c = await db.query<{ n: number }>(`select count(*)::int as n from ${quoteIdent(schema)}.${quoteIdent(t.name)}`)
          rowCount = c.rows[0]?.n ?? 0
        } catch {
          rowCount = -1
        }
        tables.push({
          name: t.name,
          isView: views.has(t.name),
          rlsEnabled: rlsMap.get(t.name) ?? null,
          rowCount,
          primaryKey: t.primaryKey,
          columns: t.columns.map((c) => ({
            name: c.name,
            type: c.udtName,
            nullable: c.isNullable,
            hasDefault: c.hasDefault,
            isPrimaryKey: c.isPrimaryKey,
          })),
          foreignKeys: schemaInfo.foreignKeys
            .filter((fk) => fk.srcSchema === schema && fk.srcTable === t.name)
            .map((fk) => ({
              columns: fk.srcColumns,
              target: `${fk.tgtSchema}.${fk.tgtTable}`,
              targetColumns: fk.tgtColumns,
            })),
        })
      }
      return { schema, tables }
    }

    case 'list_policies': {
      const schema = String(args.schema || 'public')
      const res = await db.query(
        `select schemaname as schema, tablename as table, policyname as name, cmd, permissive, roles, qual as using_expr, with_check
         from pg_policies where schemaname = $1 order by tablename, policyname`,
        [schema]
      )
      return { schema, policies: res.rows }
    }

    case 'list_functions_and_triggers': {
      const schema = String(args.schema || 'public')
      const [fns, trgs] = await Promise.all([
        db.query(
          `select p.proname as name, pg_get_function_identity_arguments(p.oid) as args, t.typname as returns, l.lanname as language, p.prosecdef as security_definer
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_type t on t.oid = p.prorettype join pg_language l on l.oid = p.prolang
           where n.nspname = $1 and p.prokind = 'f' order by p.proname`,
          [schema]
        ),
        db.query(
          `select tg.tgname as name, c.relname as table,
                  case when (tg.tgtype & 2) <> 0 then 'BEFORE' else 'AFTER' end as timing,
                  array_remove(array[
                    case when (tg.tgtype & 4) <> 0 then 'INSERT' end,
                    case when (tg.tgtype & 8) <> 0 then 'DELETE' end,
                    case when (tg.tgtype & 16) <> 0 then 'UPDATE' end], null) as events,
                  p.proname as function
           from pg_trigger tg join pg_class c on c.oid = tg.tgrelid join pg_namespace n on n.oid = c.relnamespace join pg_proc p on p.oid = tg.tgfoid
           where n.nspname = $1 and not tg.tgisinternal order by c.relname, tg.tgname`,
          [schema]
        ),
      ])
      return { schema, functions: fns.rows, triggers: trgs.rows }
    }

    case 'list_migrations': {
      const limit = Math.max(1, Math.min(200, Number(args.limit ?? 50)))
      const res = await db.query(
        `select version, name, applied_at from supabase_migrations.schema_migrations order by version desc limit $1`,
        [limit]
      )
      return { migrations: res.rows, failed: db.migrationFailure }
    }

    case 'run_read_sql': {
      const query = String(args.query ?? '').trim()
      if (!query) return { error: 'query is required' }
      const stmts = splitStatements(query)
      if (stmts.length !== 1 || !READ_ONLY_SQL_RE.test(stmts[0])) {
        return { error: 'run_read_sql only allows a single SELECT / WITH / SHOW / EXPLAIN / VALUES / TABLE statement.' }
      }
      const started = Date.now()
      const res = await db.query(stmts[0])
      return {
        rows: res.rows.slice(0, 200),
        rowCount: res.rows.length,
        truncated: res.rows.length > 200,
        ms: Date.now() - started,
      }
    }

    case 'get_auth_config': {
      return {
        oauthProviders: info?.oauthProviders ?? [],
        inbox: info?.inbox ?? false,
        sms: info?.sms ?? { custom: false },
        settings: info?.authSettings ? redactSettings(info.authSettings) : null,
      }
    }

    case 'list_users': {
      const limit = Math.max(1, Math.min(200, Number(args.limit ?? 50)))
      const search = typeof args.search === 'string' ? args.search.trim().toLowerCase() : ''
      const res = await db.query(
        `select id, email, phone, role, is_anonymous, email_confirmed_at, phone_confirmed_at, last_sign_in_at, created_at, raw_app_meta_data, raw_user_meta_data
         from auth.users order by created_at desc limit 500`
      )
      let rows = res.rows as Record<string, unknown>[]
      if (search) {
        rows = rows.filter(
          (u) =>
            String(u.email ?? '').toLowerCase().includes(search) ||
            String(u.phone ?? '').toLowerCase().includes(search) ||
            String(u.id ?? '').toLowerCase().includes(search)
        )
      }
      return { total: rows.length, users: rows.slice(0, limit) }
    }

    case 'list_storage': {
      const bucketsRes = await db.query(
        `select id, name, public, file_size_limit, allowed_mime_types, created_at from storage.buckets order by id`
      )
      const quota = info?.storage ? await info.storage.quotaStatus().catch(() => null) : null
      let objects: unknown[] | undefined
      if (typeof args.bucketId === 'string' && args.bucketId.trim()) {
        const objRes = await db.query(
          `select name, metadata, created_at, updated_at from storage.objects where bucket_id = $1 order by name limit 100`,
          [args.bucketId.trim()]
        )
        objects = objRes.rows
      }
      return { buckets: bucketsRes.rows, quota, objects }
    }

    case 'list_edge_functions': {
      const env = info?.functionEnv ?? {}
      const digests = await secretDigests(env)
      const customSecrets = Object.keys(env)
        .filter((k) => !BUILTIN_SECRETS.has(k))
        .sort()
        .map((k) => ({ name: k, sha256: digests[k] }))
      return {
        functions: info?.edgeFunctions ?? [],
        customSecrets,
        builtins: args.includeBuiltins === false ? undefined : [...BUILTIN_SECRETS],
      }
    }

    case 'list_automations': {
      let cronJobs: unknown[] = []
      let cronRuns: unknown[] = []
      let queues: unknown[] = []
      try {
        cronJobs = (await db.query(`select jobid, jobname, schedule, command, active from cron.job order by jobid`)).rows
        if (args.includeRuns !== false) {
          cronRuns = (
            await db.query(`select jobid, status, return_message, start_time, end_time from cron.job_run_details order by start_time desc limit 15`)
          ).rows
        }
      } catch {
        // cron schema unavailable on pgmem
      }
      try {
        const qNames = (
          await db.query<{ name: string }>(
            `select replace(table_name, 'q_', '') as name from information_schema.tables where table_schema = 'pgmq' and table_name like 'q\\_%' order by 1`
          )
        ).rows
        const out = []
        for (const r of qNames) {
          if (!VALID_IDENT.test(r.name)) continue
          const c = await db.query<{ depth: number }>(`select count(*)::int as depth from pgmq.${quoteIdent('q_' + r.name)}`)
          out.push({ name: r.name, depth: c.rows[0]?.depth ?? 0 })
        }
        queues = out
      } catch {
        // pgmq unavailable
      }
      return {
        cronJobs,
        cronRuns,
        queues,
        webhooks: info?.webhooks ?? [],
      }
    }

    case 'get_recent_logs': {
      const limit = Math.max(1, Math.min(200, Number(args.limit ?? 30)))
      const level = typeof args.level === 'string' ? args.level.trim().toLowerCase() : ''
      let entries = logs?.list() ?? []
      if (level && ['info', 'warn', 'error'].includes(level)) {
        entries = entries.filter((e) => e.level === level)
      }
      return { logs: entries.slice(-limit) }
    }

    case 'upsert_artifact': {
      const kindRaw = String(args.kind ?? 'document')
      const kind: 'document' | 'sql' | 'json' = kindRaw === 'sql' || kindRaw === 'json' ? kindRaw : 'document'
      const artifact: ActiveArtifact & { updatedAt: string } = {
        id: typeof args.id === 'string' && args.id.trim() ? args.id.trim() : crypto.randomUUID(),
        title: String(args.title || 'Untitled artifact'),
        kind,
        subtitle: typeof args.subtitle === 'string' && args.subtitle.trim() ? args.subtitle.trim() : undefined,
        content: String(args.content ?? ''),
        updatedAt: new Date().toISOString(),
      }
      emitArtifact(artifact)
      return { ok: true, id: artifact.id, title: artifact.title, kind: artifact.kind }
    }

    case 'execute_sql': {
      const query = String(args.query ?? '').trim()
      if (!query) return { error: 'query is required' }
      const started = Date.now()
      try {
        const statements = splitStatements(query)
        let last: EngineResults = { rows: [] }
        if (statements.length > 1) {
          const viaEngine = await db.execMany(query)
          if (viaEngine) last = viaEngine.at(-1) ?? { rows: [] }
          else {
            for (const stmt of statements) last = await db.query(stmt)
          }
        } else {
          last = await db.query(query)
        }
        db.invalidateSchemaCache()
        return {
          ok: true,
          statements: statements.length,
          rows: last.rows.slice(0, 100),
          rowCount: last.rows.length,
          affectedRows: last.affectedRows ?? null,
          ms: Date.now() - started,
        }
      } finally {
        await db.resetSession().catch(() => {})
      }
    }

    case 'create_rls_policy': {
      const schema = String(args.schema || 'public')
      const table = String(args.table || '').trim()
      const policyName = String(args.name || '').trim()
      if (!table || !policyName) return { error: 'table and name are required' }
      if (args.enableRls) {
        await db.query(`alter table ${quoteIdent(schema)}.${quoteIdent(table)} enable row level security`)
      }
      const cmd = String(args.command || 'ALL').toUpperCase()
      const behavior = String(args.behavior || 'PERMISSIVE').toUpperCase()
      if (!['ALL', 'SELECT', 'INSERT', 'UPDATE', 'DELETE'].includes(cmd)) {
        return { error: `invalid command "${cmd}"` }
      }
      if (behavior !== 'PERMISSIVE' && behavior !== 'RESTRICTIVE') {
        return { error: 'behavior must be PERMISSIVE or RESTRICTIVE' }
      }
      const roles = String(args.roles || 'public').trim() || 'public'
      let sql = `create policy ${quoteIdent(policyName)} on ${quoteIdent(schema)}.${quoteIdent(table)} as ${behavior} for ${cmd} to ${roles}`
      if (typeof args.using === 'string' && args.using.trim()) sql += ` using (${args.using.trim()})`
      if (typeof args.check === 'string' && args.check.trim()) sql += ` with check (${args.check.trim()})`
      await db.query(sql)
      db.invalidateSchemaCache()
      return { ok: true, sql }
    }

    case 'drop_rls_policy': {
      const schema = String(args.schema || 'public')
      const table = String(args.table || '').trim()
      const policyName = String(args.name || '').trim()
      if (!table || !policyName) return { error: 'table and name are required' }
      await db.query(`drop policy ${quoteIdent(policyName)} on ${quoteIdent(schema)}.${quoteIdent(table)}`)
      db.invalidateSchemaCache()
      return { ok: true }
    }

    case 'update_auth_config': {
      const settings = info?.authSettings
      if (!settings) return { error: 'auth settings are not configured' }
      const patch: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) patch[k] = v
      }
      if (Array.isArray(patch.disabledProviders)) {
        const known = info?.oauthProviders ?? []
        const unknown = patch.disabledProviders.filter((p) => !known.includes(String(p)))
        if (unknown.length > 0) return { error: `unknown provider(s): ${unknown.join(', ')}` }
      }
      const err = applyAuthSettingsPatch(settings, patch)
      if (err) return { error: err }
      await saveAuthSettings(db, settings, info?.authSettingsBaseline)
      return { ok: true, settings: redactSettings(settings) }
    }

    case 'create_user': {
      const body: Record<string, unknown> = {
        email: typeof args.email === 'string' ? args.email.trim() : undefined,
        phone: typeof args.phone === 'string' ? args.phone.trim() : undefined,
        password: typeof args.password === 'string' ? args.password : undefined,
        email_confirm: typeof args.emailConfirm === 'boolean' ? args.emailConfirm : true,
        phone_confirm: typeof args.phoneConfirm === 'boolean' ? args.phoneConfirm : true,
      }
      if (typeof args.userMetadataJson === 'string' && args.userMetadataJson.trim()) {
        body.user_metadata = JSON.parse(args.userMetadataJson)
      }
      if (typeof args.appMetadataJson === 'string' && args.appMetadataJson.trim()) {
        body.app_metadata = JSON.parse(args.appMetadataJson)
      }
      if (info?.authHandler) {
        const u = new URL('http://localhost/auth/v1/admin/users')
        const r = new Request(u, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
        const res = await info.authHandler.handle(r, { role: 'service_role', claims: { role: 'service_role' } }, u)
        const data = await res.json().catch(() => ({}))
        if (!res.ok) return { error: (data as { msg?: string; error?: string }).msg || (data as { error?: string }).error || `HTTP ${res.status}` }
        return { ok: true, user: data }
      }
      if (!body.email) return { error: 'email is required' }
      const hashed = typeof body.password === 'string' ? await hashPassword(body.password) : null
      const res = await db.query(
        `insert into auth.users (aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
         values ('authenticated', 'authenticated', $1, $2, case when $3 then now() else null end, $4, $5) returning id, email, created_at`,
        [
          String(body.email).toLowerCase(),
          hashed,
          Boolean(body.email_confirm),
          JSON.stringify({ provider: 'email', providers: ['email'], ...((body.app_metadata as object) ?? {}) }),
          JSON.stringify((body.user_metadata as object) ?? {}),
        ]
      )
      return { ok: true, user: res.rows[0] }
    }

    case 'update_user': {
      const userId = String(args.userId ?? '').trim()
      if (!userId) return { error: 'userId is required' }
      const body: Record<string, unknown> = {}
      if (typeof args.email === 'string') body.email = args.email.trim()
      if (typeof args.password === 'string') body.password = args.password
      if (typeof args.emailConfirm === 'boolean') body.email_confirm = args.emailConfirm
      if (typeof args.userMetadataJson === 'string' && args.userMetadataJson.trim()) {
        body.user_metadata = JSON.parse(args.userMetadataJson)
      }
      if (typeof args.appMetadataJson === 'string' && args.appMetadataJson.trim()) {
        body.app_metadata = JSON.parse(args.appMetadataJson)
      }
      if (info?.authHandler) {
        const u = new URL(`http://localhost/auth/v1/admin/users/${encodeURIComponent(userId)}`)
        const r = new Request(u, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
        const res = await info.authHandler.handle(r, { role: 'service_role', claims: { role: 'service_role' } }, u)
        const data = await res.json().catch(() => ({}))
        if (!res.ok) return { error: (data as { msg?: string; error?: string }).msg || `HTTP ${res.status}` }
        return { ok: true, user: data }
      }
      return { error: 'authHandler is unavailable' }
    }

    case 'delete_user': {
      const userId = String(args.userId ?? '').trim()
      if (!userId) return { error: 'userId is required' }
      if (info?.authHandler) {
        const u = new URL(`http://localhost/auth/v1/admin/users/${encodeURIComponent(userId)}`)
        const r = new Request(u, { method: 'DELETE' })
        const res = await info.authHandler.handle(r, { role: 'service_role', claims: { role: 'service_role' } }, u)
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          return { error: (data as { msg?: string; error?: string }).msg || `HTTP ${res.status}` }
        }
        return { ok: true, deletedId: userId }
      }
      await db.query(`delete from auth.users where id = $1`, [userId])
      return { ok: true, deletedId: userId }
    }

    case 'create_bucket': {
      const id = String(args.id ?? '').trim()
      if (!id) return { error: 'id is required' }
      const body: Record<string, unknown> = {
        id,
        name: id,
        public: Boolean(args.public),
      }
      if (typeof args.fileSizeLimitBytes === 'number') body.file_size_limit = args.fileSizeLimitBytes
      if (Array.isArray(args.allowedMimeTypes)) body.allowed_mime_types = args.allowedMimeTypes
      if (info?.storageHandler) {
        const u = new URL('http://localhost/storage/v1/bucket')
        const r = new Request(u, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
        const res = await info.storageHandler.handle(r, { role: 'service_role', claims: { role: 'service_role' } }, u)
        const data = await res.json().catch(() => ({}))
        if (!res.ok) return { error: (data as { message?: string; error?: string }).message || `HTTP ${res.status}` }
        return { ok: true, bucket: data }
      }
      await db.query(
        `insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ($1, $1, $2, $3, $4)`,
        [id, Boolean(args.public), args.fileSizeLimitBytes ?? null, args.allowedMimeTypes ?? null]
      )
      return { ok: true, id }
    }

    case 'delete_bucket': {
      const id = String(args.id ?? '').trim()
      if (!id) return { error: 'id is required' }
      if (info?.storageHandler) {
        const u = new URL(`http://localhost/storage/v1/bucket/${encodeURIComponent(id)}`)
        const r = new Request(u, { method: 'DELETE' })
        const res = await info.storageHandler.handle(r, { role: 'service_role', claims: { role: 'service_role' } }, u)
        const data = await res.json().catch(() => ({}))
        if (!res.ok) return { error: (data as { message?: string; error?: string }).message || `HTTP ${res.status}` }
        return { ok: true, deletedId: id }
      }
      await db.query(`delete from storage.buckets where id = $1`, [id])
      return { ok: true, deletedId: id }
    }

    case 'set_storage_quota': {
      if (!info?.storage) return { error: 'storage is not enabled' }
      if (args.unlimited) {
        await info.storage.setQuota(null)
        return { ok: true, status: await info.storage.quotaStatus() }
      }
      const q = Number(args.quotaBytes)
      if (!Number.isSafeInteger(q) || q < 0) return { error: 'quotaBytes must be a non-negative integer, or pass unlimited: true' }
      await info.storage.setQuota(q)
      return { ok: true, status: await info.storage.quotaStatus() }
    }

    case 'set_edge_secret': {
      const env = info?.functionEnv
      if (!env) return { error: 'edge functions are not configured' }
      const secretName = String(args.name ?? '').trim()
      const value = String(args.value ?? '')
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(secretName)) {
        return { error: `invalid secret name "${secretName}"` }
      }
      if (BUILTIN_SECRETS.has(secretName)) return { error: `"${secretName}" is a built-in secret and cannot be modified` }
      env[secretName] = value
      const digests = await secretDigests(env)
      return { ok: true, name: secretName, sha256: digests[secretName] }
    }

    case 'delete_edge_secret': {
      const env = info?.functionEnv
      if (!env) return { error: 'edge functions are not configured' }
      const secretName = String(args.name ?? '').trim()
      if (BUILTIN_SECRETS.has(secretName)) return { error: `"${secretName}" is a built-in secret and cannot be deleted` }
      if (!(secretName in env)) return { error: `secret "${secretName}" not found` }
      delete env[secretName]
      return { ok: true, deleted: secretName }
    }

    case 'schedule_cron_job': {
      const jobName = String(args.name ?? '').trim()
      const schedule = String(args.schedule ?? '').trim()
      const command = String(args.command ?? '').trim()
      if (!jobName || !schedule || !command) return { error: 'name, schedule, and command are required' }
      const res = await db.query(`select cron.schedule(${quoteLit(jobName)}, ${quoteLit(schedule)}, ${quoteLit(command)}) as jobid`)
      return { ok: true, jobid: res.rows[0]?.jobid ?? null, name: jobName, schedule }
    }

    case 'unschedule_cron_job': {
      const target = String(args.nameOrId ?? '').trim()
      if (!target) return { error: 'nameOrId is required' }
      const arg = /^\d+$/.test(target) ? target : quoteLit(target)
      await db.query(`select cron.unschedule(${arg})`)
      return { ok: true, unscheduled: target }
    }

    case 'manage_queue': {
      const action = String(args.action ?? '').trim().toLowerCase()
      const queueName = String(args.queueName ?? '').trim()
      if (!VALID_IDENT.test(queueName)) return { error: 'invalid queueName (letters, digits, underscores, hyphens only)' }
      if (action === 'create') {
        await db.query(`select pgmq.create(${quoteLit(queueName)})`)
        return { ok: true, action: 'create', queueName }
      }
      if (action === 'send') {
        const raw = String(args.messageJson ?? '{}')
        JSON.parse(raw)
        const res = await db.query(`select pgmq.send(${quoteLit(queueName)}, ${quoteLit(raw)}::jsonb) as msg_id`)
        return { ok: true, action: 'send', queueName, msgId: res.rows[0]?.msg_id ?? null }
      }
      if (action === 'purge') {
        await db.query(`delete from pgmq.${quoteIdent('q_' + queueName)}`)
        return { ok: true, action: 'purge', queueName }
      }
      return { error: `unknown action "${action}" — expected create, send, or purge` }
    }

    default:
      return { error: `Unknown tool: ${name}` }
  }
}

export async function handleAssistantChat(req: Request, deps: AssistantDeps): Promise<Response> {
  const { apiKey } = await resolveAssistantApiKey(deps.db)
  if (!apiKey) {
    return jsonResponse(503, {
      error: 'Gemini API key is missing. Configure it in Settings → Assistant.',
    })
  }

  const body = (await req.json().catch(() => null)) as AssistantRequestBody | null
  if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
    return jsonResponse(400, { error: 'messages array is required' })
  }

  const mode: 'ask' | 'manage' = body.mode === 'ask' ? 'ask' : 'manage'
  const tools: FunctionDeclaration[] = mode === 'manage' ? [...READ_TOOLS, ...WRITE_TOOLS] : READ_TOOLS

  const contents: Content[] = body.messages
    .filter((m) => typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-30)
    .map((m) => {
      const attachmentText =
        m.attachments && m.attachments.length > 0
          ? `[Attached workspace context: ${m.attachments.map((a) => `${a.kind}:${a.label}`).join(', ')}]\n\n`
          : ''
      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: `${attachmentText}${m.text}` }],
      }
    })

  if (contents.length === 0) {
    return jsonResponse(400, { error: 'At least one non-empty message is required' })
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  })

  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
        } catch {
          // stream closed
        }
      }

      try {
        try {
          controller.enqueue(encoder.encode(': stream-open\n\n'))
        } catch {
          // stream closed
        }

        let pendingPostToolFollowup = false

        for (let turn = 0; turn < MAX_TOOL_TURNS; turn++) {
          if (req.signal.aborted) break

          const streamResp = await ai.models.generateContentStream({
            model: ASSISTANT_MODEL,
            contents,
            config: {
              systemInstruction: buildSystemInstruction(mode, body.activeArtifact),
              tools: [{ functionDeclarations: tools }],
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          })

          const modelParts: Part[] = []
          let turnText = ''
          for await (const chunk of streamResp) {
            if (req.signal.aborted) break
            const parts = chunk.candidates?.[0]?.content?.parts
            if (parts && parts.length > 0) {
              for (const part of parts) {
                modelParts.push(part)
                if (typeof part.text === 'string' && part.text.length > 0 && !part.thought) {
                  turnText += part.text
                  send({ type: 'text_delta', delta: part.text })
                }
              }
            } else if (typeof chunk.text === 'string' && chunk.text.length > 0) {
              modelParts.push({ text: chunk.text })
              turnText += chunk.text
              send({ type: 'text_delta', delta: chunk.text })
            }
          }

          const functionCalls = modelParts.filter((p) => p.functionCall).map((p) => p.functionCall!)
          if (functionCalls.length === 0) {
            if (pendingPostToolFollowup && turnText.trim().length === 0 && !req.signal.aborted) {
              await streamPostToolSummary(ai, contents, mode, body.activeArtifact, req.signal, send)
            }
            pendingPostToolFollowup = false
            break
          }

          if (turnText.trim().length === 0 && !req.signal.aborted) {
            await streamPreToolNarration(
              ai,
              contents,
              functionCalls.map((fc) => ({
                name: fc.name,
                args: (fc.args ?? {}) as Record<string, unknown>,
              })),
              mode,
              body.activeArtifact,
              req.signal,
              send
            )
          }

          contents.push({ role: 'model', parts: modelParts })

          const responseParts: Part[] = []
          for (const fc of functionCalls) {
            const callName = fc.name ?? 'unknown'
            const callArgs = (fc.args ?? {}) as Record<string, unknown>
            const callId = fc.id || crypto.randomUUID()
            const target = targetForCall(callName, callArgs)

            send({ type: 'tool_start', id: callId, name: callName, target })
            const started = Date.now()

            let toolResult: unknown
            let status: 'complete' | 'error' = 'complete'
            try {
              toolResult = await runTool(callName, callArgs, mode, deps, (artifact) => {
                send({ type: 'artifact', artifact })
              })
              if (toolResult && typeof toolResult === 'object' && 'error' in toolResult && (toolResult as { error?: unknown }).error) {
                status = 'error'
              }
            } catch (err) {
              status = 'error'
              toolResult = { error: err instanceof Error ? err.message : String(err) }
            }

            const durationMs = Date.now() - started
            send({
              type: 'tool_end',
              id: callId,
              name: callName,
              target,
              status,
              durationMs,
              summary:
                status === 'error'
                  ? String((toolResult as { error?: unknown }).error ?? 'Tool failed')
                  : undefined,
            })

            responseParts.push({
              functionResponse: {
                id: fc.id,
                name: callName,
                response: { result: toolResult },
              },
            })
          }

          pendingPostToolFollowup = true
          contents.push({ role: 'user', parts: responseParts })
        }

        if (pendingPostToolFollowup && !req.signal.aborted) {
          await streamPostToolSummary(ai, contents, mode, body.activeArtifact, req.signal, send)
        }

        send({ type: 'done' })
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        send({ type: 'error', message: msg })
      } finally {
        try {
          controller.close()
        } catch {
          // already closed
        }
      }
    },
  })

  return new Response(stream, {
    status: 200,
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      'x-accel-buffering': 'no',
      connection: 'keep-alive',
    },
  })
}

export async function handleAssistantTitle(req: Request, deps?: { db?: Database }): Promise<Response> {
  let body: { messages?: { role: string; text: string }[] } = {}
  try {
    body = (await req.json()) as { messages?: { role: string; text: string }[] }
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON body.' })
  }

  const msgs = Array.isArray(body.messages) ? body.messages : []
  const firstUser = msgs.find((m) => m.role === 'user' && typeof m.text === 'string' && m.text.trim())?.text.trim() ?? ''
  if (!firstUser) {
    return jsonResponse(200, { title: 'New chat' })
  }

  const fallbackTitle = () => {
    const clean = firstUser.replace(/\s+/g, ' ').trim()
    return clean.length > 44 ? `${clean.slice(0, 44).trim()}…` : clean
  }

  const { apiKey } = await resolveAssistantApiKey(deps?.db)
  if (!apiKey) {
    return jsonResponse(200, { title: fallbackTitle() })
  }

  const snippet = msgs
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .slice(0, 4)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text.trim().slice(0, 400)}`)
    .join('\n')

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
    const res = await ai.models.generateContent({
      model: ASSISTANT_MODEL,
      contents: snippet,
      config: {
        systemInstruction:
          'Generate a concise, descriptive 2 to 5 word title for this chat in the same language as the user message. Return only the plain title text with no quotes, markdown, or trailing punctuation.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
    const raw = (res.text ?? '')
      .replace(/["'`*_#]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[.!?:;]+$/, '')
    const title = raw ? (raw.length > 52 ? `${raw.slice(0, 52).trim()}…` : raw) : fallbackTitle()
    return jsonResponse(200, { title })
  } catch {
    return jsonResponse(200, { title: fallbackTitle() })
  }
}
