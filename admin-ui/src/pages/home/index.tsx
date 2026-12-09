import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Braces,
  Check,
  Code2,
  Copy,
  FileCode2,
  HardDrive,
  KeyRound,
  ScrollText,
  ShieldAlert,
  Table2,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api, type LogEntry, type Stats, type TableInfo } from "../../api";
import { Finding, fetchFindings } from "../../components/advisor";
import { CopyButton, Spinner, Time, useCopy } from "../../components/ui";
import { navigate } from "../../lib/router";
import { apiUrl, inProcessSnippet } from "../../lib/snippet";

interface Migration {
  version: string;
  name: string | null;
  applied_at: string;
}

type CodeTab = "in-process" | "supabase-js" | "curl" | "auth" | "storage";

export function HomePage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [migrations, setMigrations] = useState<Migration[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [issues, setIssues] = useState<Finding[]>([]);
  const [loading, setLoading] = useState(true);
  const [codeTab, setCodeTab] = useState<CodeTab>("in-process");

  const url = apiUrl();
  const urlCopy = useCopy(url, "API URL");

  useEffect(() => {
    Promise.allSettled([
      api.stats(),
      api.tables(),
      api.migrations(),
      api.logs(),
      fetchFindings(),
    ]).then(([s, t, m, l, f]) => {
      if (s.status === "fulfilled") setStats(s.value);
      setTables(t.status === "fulfilled" ? t.value : []);
      if (m.status === "fulfilled") setMigrations(m.value);
      if (l.status === "fulfilled") setLogs(l.value);
      if (f.status === "fulfilled") setIssues(f.value);
      setLoading(false);
    });
  }, []);

  if (loading) return <Spinner />;

  const totalRows = tables.reduce((s, t) => s + t.rowCount, 0);
  const lastMigration = migrations[migrations.length - 1];
  const recentLogs = logs.slice(-5).reverse();
  const errorCount = logs.filter((l) => l.level === "error").length;

  const snippets: Record<CodeTab, { file: string; lang: string; code: string }> = {
    "in-process": {
      file: "server.ts",
      lang: "typescript",
      code: inProcessSnippet(),
    },
    "supabase-js": {
      file: "client.ts",
      lang: "typescript",
      code: `import { createClient } from '@supabase/supabase-js'\n\nconst supabase = createClient('${url}', process.env.SUPABASE_ANON_KEY!)\n\nconst { data, error } = await supabase\n  .from('${tables[0]?.name ?? "todos"}')\n  .select('*')\n  .limit(10)`,
    },
    curl: {
      file: "request.sh",
      lang: "bash",
      code: `curl -s "${url}/rest/v1/${tables[0]?.name ?? "todos"}?select=*&limit=5" \\\n  -H "apikey: $SUPABASE_ANON_KEY" \\\n  -H "Authorization: Bearer $SUPABASE_ANON_KEY"`,
    },
    auth: {
      file: "auth.ts",
      lang: "typescript",
      code: `const { data, error } = await supabase.auth.signInWithPassword({\n  email: 'user@example.com',\n  password: 'your-password',\n})`,
    },
    storage: {
      file: "storage.ts",
      lang: "typescript",
      code: `const { data, error } = await supabase.storage\n  .from('public')\n  .upload('avatar.png', file)`,
    },
  };

  return (
    <div className="h-full overflow-y-auto bg-[var(--color-paper)] text-[var(--color-obsidian)]">
      {/* ── 1. Hero Band ── */}
      <section className="px-6 pt-24 pb-10 md:px-8 md:pt-24 md:pb-12">
        <div className="mx-auto w-full max-w-[1040px]">
          {/* Top Greeting */}
          <h1 className="text-[24px] font-medium tracking-[-0.02em] text-[var(--color-obsidian)] sm:text-[26px]">
            Welcome to PWB Studio
          </h1>

          <div className="mt-5 space-y-3">
            {/* Panel 1: Runtime Overview Banner */}
            <div className="rounded-[18px] bg-[var(--color-ash)] p-5 sm:p-6">
              <h2 className="text-[15px] font-semibold text-[var(--color-obsidian)]">
                Supabase-compatible PWB In-Process Postgres Runtime
              </h2>
              <p className="mt-1 text-[14px] leading-[1.5] text-[var(--color-graphite)]">
                Postgres, PostgREST, GoTrue Auth, Object Storage, Edge Functions, and Realtime in one self-contained runtime.
              </p>
              <p className="mt-1 text-[13.5px] text-[var(--color-smoke)] tabular-nums">
                {stats?.version ? `Postgres ${stats.version}` : "Postgres runtime"} · {stats?.tables ?? 0} tables ({totalRows.toLocaleString()} rows) · {stats?.users ?? 0} auth users · {stats?.dbSize ?? "—"} · Last migration: {lastMigration ? (lastMigration.name ?? lastMigration.version) : "None"}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate("sql")}
                  className="inline-flex h-9 items-center justify-center rounded-full bg-[var(--color-obsidian)] px-4 text-[13px] font-medium text-[var(--color-paper)] transition-opacity hover:opacity-90 motion-reduce:transition-none"
                >
                  Get started
                </button>
                <button
                  type="button"
                  onClick={() => navigate("table")}
                  className="inline-flex h-9 items-center justify-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-paper)] px-4 text-[13px] font-medium text-[var(--color-obsidian)] transition-colors hover:bg-[var(--color-whisper)] motion-reduce:transition-none"
                >
                  Browse tables
                </button>
              </div>
            </div>

            {/* Panel 2: Compact Status / Advisor Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[var(--color-ash)] px-5 py-3.5 sm:px-6">
              <div className="flex min-w-0 items-center gap-3.5">
                <span
                  className={
                    "flex size-7 shrink-0 items-center justify-center rounded-full border " +
                    (issues.length > 0
                      ? "border-[var(--brand)]/40 text-[var(--brand)]"
                      : "border-[#1b7f46]/40 text-[#1b7f46] dark:border-[#4ade80]/40 dark:text-[#4ade80]")
                  }
                >
                  {issues.length > 0 ? (
                    <ShieldAlert size={14} strokeWidth={2} />
                  ) : (
                    <Activity size={14} strokeWidth={2} />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[var(--color-obsidian)]">
                    {issues.length > 0
                      ? `${issues.length} advisor ${issues.length === 1 ? "finding" : "findings"} to review.`
                      : "Instance healthy — all schema & security checks pass."}
                  </p>
                  <p className="truncate text-[13px] text-[var(--color-smoke)] tabular-nums">
                    Endpoint: {url} · {logs.length} requests logged{errorCount > 0 ? ` (${errorCount} errors)` : ""}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={urlCopy.copy}
                  title={urlCopy.copied ? "Copied!" : "Copy API URL"}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--color-hairline)] bg-[var(--color-paper)] px-3 text-[12.5px] font-medium text-[var(--color-obsidian)] transition-colors hover:bg-[var(--color-whisper)] motion-reduce:transition-none"
                >
                  {urlCopy.copied ? (
                    <Check size={12} strokeWidth={2} className="text-[var(--brand)]" />
                  ) : (
                    <Copy size={12} strokeWidth={1.75} className="text-[var(--color-graphite)]" />
                  )}
                  <span>{urlCopy.copied ? "Copied" : "Copy URL"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(issues.length > 0 ? "advisor" : "logs")}
                  className="inline-flex h-8 items-center justify-center rounded-full bg-[var(--color-obsidian)] px-4 text-[13px] font-medium text-[var(--color-paper)] transition-opacity hover:opacity-90 motion-reduce:transition-none"
                >
                  {issues.length > 0 ? "Review findings" : "View logs"}
                </button>
              </div>
            </div>

            {/* Panel 3: Start Using Your API Keys + Quickstart Code Box */}
            <div className="rounded-[18px] bg-[var(--color-ash)] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-4">
                <div className="flex min-w-0 items-center gap-3">
                  <KeyRound size={18} strokeWidth={1.75} className="shrink-0 text-[var(--color-smoke)]" />
                  <div className="min-w-0">
                    <h2 className="text-[14.5px] font-semibold text-[var(--color-obsidian)]">
                      Start using your API keys
                    </h2>
                    <p className="text-[13px] text-[var(--color-smoke)]">
                      You can manage and create API keys or connect directly over REST and SQL.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("settings", "api-keys")}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--color-hairline)] bg-[var(--color-paper)] px-3.5 text-[13px] font-medium text-[var(--color-obsidian)] transition-colors hover:bg-[var(--color-whisper)] motion-reduce:transition-none"
                >
                  <span>API keys</span>
                  <ArrowUpRight size={13} strokeWidth={1.75} />
                </button>
              </div>

              <div className="overflow-hidden rounded-[14px] border border-[var(--color-hairline)] bg-[var(--color-paper)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-hairline)] px-3 py-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: "in-process", label: "Code", icon: Code2 },
                        { id: "supabase-js", label: "SDK", icon: Braces },
                        { id: "curl", label: "cURL", icon: Terminal },
                        { id: "auth", label: "Auth", icon: KeyRound },
                        { id: "storage", label: "Storage", icon: HardDrive },
                      ] as const
                    ).map((t) => {
                      const active = codeTab === t.id;
                      const TabIcon = t.icon;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setCodeTab(t.id)}
                          className={
                            "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors motion-reduce:transition-none " +
                            (active
                              ? "bg-[var(--color-ash)] font-medium text-[var(--color-obsidian)]"
                              : "text-[var(--color-smoke)] hover:text-[var(--color-obsidian)]")
                          }
                        >
                          <TabIcon size={14} strokeWidth={1.75} />
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate("sql")}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[13px] font-medium text-[var(--color-obsidian)] transition-colors hover:text-[var(--brand)]"
                  >
                    <span>Open SQL</span>
                    <ArrowUpRight size={13} strokeWidth={1.75} />
                  </button>
                </div>

                <div className="flex items-center justify-between px-4 pt-3 pb-1">
                  <span className="font-mono text-[12px] text-[var(--color-smoke)]">
                    {snippets[codeTab].lang} · {snippets[codeTab].file}
                  </span>
                  <CopyButton
                    value={snippets[codeTab].code}
                    label="snippet"
                    className="text-[var(--color-graphite)] hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]"
                  />
                </div>
                <pre className="overflow-x-auto px-4 pt-1 pb-4 font-mono text-[12.5px] leading-[1.65] text-[var(--color-obsidian)]">
                  <code>{snippets[codeTab].code}</code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. Workspace Surfaces Grid ── */}
      <section className="border-t border-b border-[var(--color-hairline)] px-6 py-12 md:px-8 md:py-16">
        <div className="mx-auto w-full max-w-[1040px] space-y-8">
          <div className="max-w-[650px]">
            <h2 className="text-[clamp(24px,2.5vw,32px)] leading-[1.15] font-medium tracking-[-0.01em] text-[var(--color-obsidian)]">
              Workspace surfaces
            </h2>
            <p className="mt-2 text-[15px] leading-[1.6] text-[var(--color-graphite)]">
              Direct inspection and management across every database, authentication, storage, and API layer.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <FeatureCard
              icon={Table2}
              title="Table Editor"
              description={`Inspect and edit ${stats?.tables ?? 0} tables with ${totalRows.toLocaleString()} rows, foreign-key pickers, and inline filters.`}
              meta={`${stats?.tables ?? 0} tables`}
              onClick={() => navigate("table")}
            />
            <FeatureCard
              icon={Terminal}
              title="SQL Console"
              description="Run schema-aware queries, preview role permissions, format SQL, and save reusable query tabs."
              meta="Direct Postgres"
              onClick={() => navigate("sql")}
            />
            <FeatureCard
              icon={KeyRound}
              title="Authentication"
              description={`Manage ${stats?.users ?? 0} GoTrue identities, JWT claims, providers, and anonymous sign-in policies.`}
              meta={`${stats?.users ?? 0} users`}
              onClick={() => navigate("auth")}
            />
            <FeatureCard
              icon={HardDrive}
              title="Storage Buckets"
              description={`Browse ${stats?.buckets ?? 0} object buckets and ${stats?.objects ?? 0} files with per-bucket access rules.`}
              meta={`${stats?.objects ?? 0} objects`}
              onClick={() => navigate("storage")}
            />
            <FeatureCard
              icon={FileCode2}
              title="Edge Functions"
              description="Inspect, configure secrets, and test in-process Deno.serve handlers directly from the studio."
              meta="In-process"
              onClick={() => navigate("functions")}
            />
            <FeatureCard
              icon={ScrollText}
              title="Request Logs"
              description={
                errorCount > 0
                  ? `${logs.length} recorded requests with ${errorCount} runtime errors awaiting review.`
                  : `${logs.length} recorded API and database requests with zero runtime errors.`
              }
              meta={`${logs.length} entries`}
              onClick={() => navigate("logs")}
            />
          </div>

          {/* Public tables quick jump */}
          {tables.length > 0 && (
            <div className="oai-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[16px] font-medium text-[var(--color-obsidian)]">
                    Public schema tables
                  </h3>
                  <p className="mt-0.5 text-[13px] text-[var(--color-graphite)]">
                    Jump straight to a table grid or open the full database catalog.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("database", "tables")}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--brand)] hover:underline underline-offset-4"
                >
                  <span>View catalog</span>
                  <ArrowRight size={13} strokeWidth={1.75} />
                </button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {tables.slice(0, 14).map((t) => (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => navigate("table", t.name)}
                    className="inline-flex items-center gap-2 rounded-[2.5rem] border border-[var(--color-hairline)] bg-[var(--color-paper)] px-3 py-1 font-mono text-[12px] font-medium text-[var(--color-obsidian)] transition-colors hover:border-[var(--brand)]/50 hover:bg-[var(--brand-soft)] tabular-nums motion-reduce:transition-none"
                  >
                    <span>{t.name}</span>
                    <span className="text-[11px] font-normal text-[var(--color-graphite)]">
                      {t.rowCount}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── 3. Inspection Surfaces ── */}
      <section className="border-b border-[var(--color-hairline)] px-6 py-12 md:px-8 md:py-16">
        <div className="mx-auto grid w-full max-w-[1040px] grid-cols-1 gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => navigate("database", "visualizer")}
            className="oai-card group block w-full p-6 text-left transition-colors hover:bg-[var(--color-whisper)] motion-reduce:transition-none"
          >
            <span className="inline-block rounded-[4px] bg-[var(--brand-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--brand)]">
              Schema &amp; RLS
            </span>
            <h3 className="mt-3 text-[18px] leading-[1.3] font-medium text-[var(--color-obsidian)]">
              Schema Visualizer &amp; Policies
            </h3>
            <p className="mt-2 text-[14px] leading-[1.55] text-[var(--color-graphite)]">
              Trace foreign-key graphs across your public schema and audit Row Level Security policies in one view.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--brand)] group-hover:underline underline-offset-4">
              <span>Explore schema graph</span>
              <ArrowRight size={14} strokeWidth={1.75} />
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate("realtime")}
            className="oai-card group block w-full p-6 text-left transition-colors hover:bg-[var(--color-whisper)] motion-reduce:transition-none"
          >
            <span className="inline-block rounded-[4px] bg-[var(--brand-soft)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--brand)]">
              WebSockets
            </span>
            <h3 className="mt-3 text-[18px] leading-[1.3] font-medium text-[var(--color-obsidian)]">
              Realtime Inspector
            </h3>
            <p className="mt-2 text-[14px] leading-[1.55] text-[var(--color-graphite)]">
              Subscribe to live postgres_changes, test broadcast messages, and inspect Phoenix channel payloads.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--brand)] group-hover:underline underline-offset-4">
              <span>Open live channels</span>
              <ArrowRight size={14} strokeWidth={1.75} />
            </span>
          </button>
        </div>
      </section>

      {/* ── 4. Operational Index (Advisor, Migrations, Recent Logs) ── */}
      <section className="px-6 py-12 md:px-8 md:py-16">
        <div className="mx-auto grid w-full max-w-[1040px] grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Column 1: Advisor */}
          <div className="oai-card p-6">
            <div className="flex items-center justify-between border-b border-[var(--color-hairline)] pb-3">
              <h3 className="text-[15px] font-medium text-[var(--color-obsidian)]">Advisor</h3>
              {issues.length > 0 && (
                <button
                  onClick={() => navigate("advisor")}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--brand)] hover:underline underline-offset-4"
                >
                  <span>View all ({issues.length})</span>
                  <ArrowRight size={12} strokeWidth={1.75} />
                </button>
              )}
            </div>

            <div className="mt-4 space-y-2.5">
              {issues.length === 0 ? (
                <div className="rounded-[2rem] bg-[#effaf3] p-4 dark:bg-[#14361a]/60">
                  <p className="text-[13px] font-medium text-[#14361a] dark:text-[#def3e5]">
                    All security &amp; schema checks pass
                  </p>
                  <p className="mt-1 text-[12.5px] leading-[1.5] text-[#2c6732] dark:text-[#9fddb1]">
                    No missing RLS policies, unindexed foreign keys, or exposed tables detected.
                  </p>
                </div>
              ) : (
                issues.slice(0, 4).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => navigate("advisor")}
                    className="block w-full rounded-[2rem] border border-[var(--color-hairline)] bg-[var(--color-paper)] p-3.5 text-left transition-colors hover:bg-[var(--color-whisper)] motion-reduce:transition-none"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-graphite)]">
                      <span className="truncate font-mono">
                        {f.level} · {f.entity}
                      </span>
                      <ShieldAlert
                        size={13}
                        strokeWidth={1.75}
                        className={
                          f.level === "critical"
                            ? "shrink-0 text-[#b51c04] dark:text-[#f87171]"
                            : "shrink-0 text-[#e3731d] dark:text-[#f4be26]"
                        }
                      />
                    </div>
                    <p className="mt-1 text-[13px] font-medium text-[var(--color-obsidian)]">
                      {f.title}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Column 2: Recent Migrations */}
          <div className="oai-card p-6">
            <div className="flex items-center justify-between border-b border-[var(--color-hairline)] pb-3">
              <h3 className="text-[15px] font-medium text-[var(--color-obsidian)]">Migrations</h3>
              <button
                onClick={() => navigate("database", "migrations")}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--brand)] hover:underline underline-offset-4"
              >
                <span>Catalog</span>
                <ArrowRight size={12} strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-3 divide-y divide-[var(--color-hairline)]">
              {migrations.length === 0 ? (
                <p className="py-5 text-[13px] text-[var(--color-graphite)]">
                  No migrations applied yet. Add SQL files under{" "}
                  <code className="font-mono text-[12px] text-[var(--color-obsidian)]">
                    supabase/migrations/
                  </code>
                  .
                </p>
              ) : (
                migrations
                  .slice(-5)
                  .reverse()
                  .map((m) => (
                    <div key={m.version} className="py-3 first:pt-1">
                      <div className="flex items-center justify-between text-[11px] text-[var(--color-graphite)] tabular-nums">
                        <span className="font-mono font-medium text-[var(--brand)]">
                          v{m.version}
                        </span>
                        <Time value={m.applied_at} />
                      </div>
                      <p className="mt-1 truncate text-[13px] font-medium text-[var(--color-obsidian)]">
                        {m.name ?? "Unnamed migration"}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </div>

          {/* Column 3: Recent Request Logs */}
          <div className="oai-card p-6">
            <div className="flex items-center justify-between border-b border-[var(--color-hairline)] pb-3">
              <h3 className="text-[15px] font-medium text-[var(--color-obsidian)]">Recent Logs</h3>
              <button
                onClick={() => navigate("logs")}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--brand)] hover:underline underline-offset-4"
              >
                <span>Stream logs</span>
                <ArrowRight size={12} strokeWidth={1.75} />
              </button>
            </div>

            <div className="mt-3 divide-y divide-[var(--color-hairline)]">
              {recentLogs.length === 0 ? (
                <p className="py-5 text-[13px] text-[var(--color-graphite)]">
                  No request log entries recorded yet.
                </p>
              ) : (
                recentLogs.map((l, i) => (
                  <div key={i} className="py-3 first:pt-1">
                    <div className="flex items-center justify-between text-[11px] text-[var(--color-graphite)] tabular-nums">
                      <span
                        className={
                          "font-mono font-medium uppercase " +
                          (l.level === "error"
                            ? "text-[#b51c04] dark:text-[#f87171]"
                            : "text-[var(--brand)]")
                        }
                      >
                        {l.level}
                      </span>
                      <Time value={l.ts} format="time" />
                    </div>
                    <p className="mt-1 truncate font-mono text-[12px] text-[var(--color-obsidian)]">
                      {l.msg}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. Minimal Hairline Footer ── */}
      <footer className="mt-8 border-t border-[var(--color-hairline)] px-6 py-8 text-[13px] text-[var(--color-graphite)] md:px-8">
        <div className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-4">
          <span className="font-medium text-[var(--color-obsidian)]">
            PWB Developer Studio · Local Supabase-compatible Postgres runtime
          </span>
          <div className="flex flex-wrap items-center gap-5 text-[var(--color-graphite)]">
            <button
              type="button"
              onClick={() => navigate("database", "tables")}
              className="transition-colors hover:text-[var(--brand)]"
            >
              Database
            </button>
            <button
              type="button"
              onClick={() => navigate("sql")}
              className="transition-colors hover:text-[var(--brand)]"
            >
              SQL Console
            </button>
            <button
              type="button"
              onClick={() => navigate("settings")}
              className="transition-colors hover:text-[var(--brand)]"
            >
              Settings
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
  meta,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  meta: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="oai-card group flex flex-col justify-between p-6 text-left transition-colors hover:bg-[var(--color-whisper)] motion-reduce:transition-none"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex size-9 items-center justify-center rounded-[8px] border border-[var(--color-hairline)] bg-[var(--color-paper)] text-[var(--color-obsidian)] transition-colors group-hover:border-[var(--brand)]/40 group-hover:bg-[var(--brand-soft)] group-hover:text-[var(--brand)]">
            <Icon size={17} strokeWidth={1.75} />
          </span>
          <span className="rounded-[4px] bg-[var(--color-whisper)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--color-graphite)] tabular-nums">
            {meta}
          </span>
        </div>
        <h3 className="mt-4 text-[16px] leading-[1.35] font-medium text-[var(--color-obsidian)]">
          {title}
        </h3>
        <p className="mt-1.5 text-[13.5px] leading-[1.55] text-[var(--color-graphite)]">
          {description}
        </p>
      </div>

      <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--brand)] group-hover:underline underline-offset-4">
        <span>Open</span>
        <ArrowRight size={13} strokeWidth={1.75} />
      </span>
    </button>
  );
}
