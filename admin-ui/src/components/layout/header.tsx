import { Menu, Moon, Search, Sun, X } from "lucide-react";
import { useState } from "react";
import { useResolvedTheme, useThemePref } from "../../lib/prefs";
import { AssistantKnotIcon } from "../../pages/assistant/sider";
import { Button } from "../ui";

import { ConnectDialog } from "./connect-dialog";
import { type Tab } from "./nav";

/**
 * PWB Top Application Bar (Project Overview):
 * - Frosted-glass ::before gradient backdrop fading from top (0.92) to bottom (0)
 * - Clean utility controls and Connect CTA
 */
export function Header({
  onMenuClick,
  mobileNavOpen,
  assistantOpen,
  onAssistantToggle,
}: {
  tab?: Tab;
  onTab?: (t: Tab) => void;
  onMenuClick?: () => void;
  mobileNavOpen?: boolean;
  assistantOpen?: boolean;
  onAssistantToggle?: () => void;
}) {
  const [connect, setConnect] = useState(false);
  const resolvedTheme = useResolvedTheme();
  const [, setThemePref] = useThemePref();

  return (
    <header className="app-header pointer-events-none absolute top-0 right-0 left-0 z-40">
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-4 md:px-6">
        {onMenuClick && (
          <Button
            variant="ghost"
            size="icon"
            className="pointer-events-auto size-9 shrink-0 md:hidden"
            aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileNavOpen}
            onClick={onMenuClick}
          >
            {mobileNavOpen ? <X size={18} strokeWidth={1.75} /> : <Menu size={18} strokeWidth={1.75} />}
          </Button>
        )}

        {/* Right utility controls + PWB Burnt Orange Connect CTA */}
        <div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }))}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-paper)] text-[14px] text-[var(--color-graphite)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--color-obsidian)] motion-reduce:transition-none sm:w-56 sm:justify-between sm:px-4"
            title="Search (Ctrl+K)"
            aria-label="Search"
          >
            <span className="hidden truncate text-[13px] font-normal text-[var(--color-graphite)] sm:inline">
              Search studio…
            </span>
            <Search size={14} strokeWidth={1.75} className="shrink-0" />
          </button>

          {onAssistantToggle && (
            <Button
              variant="ghost"
              size="icon"
              className={
                assistantOpen
                  ? "size-9 shrink-0 bg-[var(--brand-soft)] text-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
                  : "size-9 shrink-0"
              }
              title="AI Assistant"
              aria-label="Open AI Assistant widget"
              aria-expanded={assistantOpen}
              onClick={onAssistantToggle}
            >
              <AssistantKnotIcon size={17} />
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="size-9 shrink-0"
            title={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            onClick={() => setThemePref(resolvedTheme === "dark" ? "light" : "dark")}
          >
            {resolvedTheme === "dark" ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
          </Button>

          <button
            type="button"
            onClick={() => setConnect(true)}
            className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[var(--color-obsidian)] px-3.5 text-[13px] font-medium leading-none text-[var(--color-paper)] transition-opacity hover:opacity-90 motion-reduce:transition-none sm:px-4"
          >
            Connect to your project
          </button>
        </div>
      </div>

      <ConnectDialog open={connect} onClose={() => setConnect(false)} />
    </header>
  );
}


