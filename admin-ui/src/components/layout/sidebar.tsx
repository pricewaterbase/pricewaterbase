import {
  LogOut,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSidebarMode } from "../../lib/prefs";
import { Logo } from "./logo";
import { NAV_SECTIONS, type NavIcon, type Tab } from "./nav";

function SidebarToggleIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className="shrink-0" aria-hidden="true">
      <path
        d="M8 5.4541C8 5.42548 8.00155 5.39716 8.00391 5.36914C7.55522 5.37527 7.18036 5.38745 6.85449 5.41406C6.32513 5.45732 5.99243 5.53344 5.74121 5.6416L5.6377 5.69043C5.14381 5.94215 4.73058 6.32494 4.44238 6.79492L4.32715 7.00098C4.19296 7.26434 4.10023 7.61261 4.05078 8.21777C4.00041 8.83458 4 9.62723 4 10.7637V13.2363C4 14.3728 4.00039 15.1654 4.05078 15.7822C4.10023 16.3871 4.19298 16.7347 4.32715 16.998L4.44238 17.2041C4.73056 17.6741 5.14377 18.0568 5.6377 18.3086L5.74121 18.3574C5.99244 18.4656 6.32506 18.5417 6.85449 18.585C7.17941 18.6115 7.55304 18.6228 8 18.6289V5.4541ZM22 13.2363C22 14.3396 22.001 15.2273 21.9424 15.9443C21.8903 16.5821 21.7876 17.1524 21.5605 17.6816L21.4551 17.9063C20.9758 18.8468 20.211 19.6115 19.2705 20.0908C18.6783 20.3925 18.0373 20.5186 17.3086 20.5781C16.5914 20.6367 15.7032 20.6357 14.5996 20.6357H9.40039C9.27572 20.6357 9.15341 20.6339 9.03418 20.6338C9.02282 20.6342 9.01146 20.6357 9 20.6357C8.98557 20.6357 8.97131 20.6334 8.95703 20.6328C8.05556 20.632 7.31 20.6287 6.69141 20.5781C6.05356 20.526 5.48347 20.4235 4.9541 20.1963L4.73047 20.0908C3.84834 19.6413 3.12017 18.9412 2.6377 18.0801L2.54492 17.9063C2.24315 17.3139 2.11717 16.6732 2.05762 15.9443C1.99905 15.2273 2 14.3396 2 13.2363V10.7637C2 9.66008 1.99903 8.77186 2.05762 8.05469C2.11716 7.32598 2.24327 6.68595 2.54492 6.09375L2.6377 5.91895C3.12017 5.05789 3.8484 4.35763 4.73047 3.9082L4.9541 3.80274C5.48344 3.57561 6.05359 3.47301 6.69141 3.4209C7.40857 3.36231 8.29681 3.36328 9.40039 3.36328H14.5996C15.7032 3.36328 16.5914 3.36231 17.3086 3.4209C18.0373 3.48044 18.6773 3.60656 19.2695 3.9082L19.4443 4.00195C20.3052 4.48442 21.0057 5.21184 21.4551 6.09375L21.5605 6.31738C21.7877 6.84672 21.8903 7.41688 21.9424 8.05469C22.001 8.77186 22 9.66008 22 10.7637V13.2363ZM10 18.6357H14.5996C15.7361 18.6357 16.5287 18.6353 17.1455 18.585C17.7507 18.5355 18.0989 18.4428 18.3623 18.3086L18.5684 18.1934C19.0383 17.9051 19.4211 17.492 19.6729 16.998L19.7217 16.8945C19.8298 16.6434 19.906 16.3112 19.9492 15.7822C19.9996 15.1654 20 14.3728 20 13.2363V10.7637C20 9.62722 19.9996 8.83458 19.9492 8.21777C19.906 7.68841 19.8299 7.35572 19.7217 7.10449L19.6729 7.00098C19.4211 6.50707 19.0383 6.09385 18.5684 5.80567L18.3623 5.69043C18.0989 5.55623 17.7507 5.46351 17.1455 5.41406C16.5287 5.36369 15.736 5.36328 14.5996 5.36328H9.99609C9.99879 5.39319 10 5.42349 10 5.4541V18.6357Z"
        fill="currentColor"
      />
    </svg>
  );
}

const RAIL_W = 58;
const PANEL_W = 236;

/**
 * PWB Primary Sidebar:
 * - Clean neutral architectural canvas with 1px hairline border-r
 * - Sharp 3px navigation rows with PWB burnt orange icon & warm soft active surface
 */
export function Sidebar({
  tab,
  onTab,
  onLogout,
  mobileOpen = false,
  onMobileClose,
}: {
  tab: Tab;
  onTab: (t: Tab) => void;
  onLogout: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}) {
  const [mode, setMode] = useSidebarMode();
  const [hovered, setHovered] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const expanded = mode === "expanded" || (mode === "hover" && hovered);
  const overlaying = mode === "hover" && hovered;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMobileClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onMobileClose]);

  const toggleSidebar = () => {
    clearTimeout(timer.current);
    setHovered(false);
    setMode(expanded ? "collapsed" : "expanded");
  };

  const enter = () => {
    if (mode !== "hover") return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHovered(true), 40);
  };
  const leave = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHovered(false), 80);
  };

  return (
    <>
      <aside
        className="relative hidden h-full shrink-0 md:block"
        style={{ width: expanded ? PANEL_W : RAIL_W }}
      >
        <div
          onMouseEnter={enter}
          onMouseLeave={leave}
          className={
            "flex h-full flex-col overflow-hidden border-r border-[var(--color-hairline)] bg-[var(--color-paper)] " +
            (overlaying ? "shadow-[var(--shadow-sm)]" : "")
          }
          style={{ width: expanded ? PANEL_W : RAIL_W }}
        >
          <div
            className={
              expanded
                ? "flex h-16 shrink-0 items-center justify-between px-4"
                : "flex shrink-0 flex-col items-center gap-2 pt-3.5 pb-2"
            }
          >
            <button
              type="button"
              onClick={() => onTab("home")}
              aria-label="PWB Home"
              className="flex shrink-0 items-center text-left transition-opacity hover:opacity-90 focus-visible:outline-none"
            >
              {expanded ? <Logo size={46} variant="full" /> : <Logo size={24} variant="icon" />}
            </button>
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
              aria-expanded={expanded}
              title={expanded ? "Collapse sidebar" : "Expand sidebar"}
              className="flex size-9 shrink-0 items-center justify-center rounded-full text-[var(--color-graphite)] transition-colors hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)] motion-reduce:transition-none"
            >
              <SidebarToggleIcon size={20} />
            </button>
          </div>
          <nav
            aria-label="Primary studio navigation"
            className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 pb-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {NAV_SECTIONS.map((s, si) => (
              <div key={si} className={si > 0 ? "mt-5" : ""}>
                {s.title && <SectionTitle title={s.title} expanded={expanded} />}
                <div className="space-y-0.5">
                  {s.items.map((n) => (
                    <NavItem
                      key={n.id}
                      icon={n.icon}
                      label={n.label}
                      active={tab === n.id}
                      expanded={expanded}
                      onClick={() => onTab(n.id)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </nav>

          <div className="shrink-0 px-2.5 py-3">
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              title={expanded ? undefined : "Log out"}
              className={
                "flex h-9 items-center rounded-full text-[13px] font-medium text-[var(--color-graphite)] transition-colors hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)] motion-reduce:transition-none " +
                (expanded ? "w-full gap-2.5 px-3" : "mx-auto size-9 justify-center")
              }
            >
              <LogOut size={16} strokeWidth={1.75} className="shrink-0" />
              {expanded && <span className="truncate">Log out</span>}
            </button>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onMobileClose}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[84vw] flex-col overflow-hidden border-r border-[var(--color-hairline)] bg-[var(--color-paper)] shadow-[var(--shadow-sm)]">
            <div className="pwb-ribbon shrink-0" aria-hidden="true" />
            <div className="flex flex-1 flex-col overflow-hidden p-4">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--color-hairline)] pb-3">
              <button
                type="button"
                onClick={() => {
                  onTab("home");
                  onMobileClose?.();
                }}
                aria-label="PWB Home"
                className="flex items-center focus-visible:outline-none"
              >
                <Logo size={38} variant="full" />
              </button>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={onMobileClose}
                className="flex size-8 items-center justify-center rounded-full text-[var(--color-graphite)] hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto pt-4">
              {NAV_SECTIONS.map((s, si) => (
                <div key={si}>
                  {s.title && <SectionTitle title={s.title} expanded />}
                  <div className="space-y-0.5">
                    {s.items.map((n) => (
                      <NavItem
                        key={n.id}
                        icon={n.icon}
                        label={n.label}
                        active={tab === n.id}
                        expanded
                        mobile
                        onClick={() => {
                          onTab(n.id);
                          onMobileClose?.();
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </nav>
            <div className="shrink-0 pt-3">
              <NavItem
                icon={LogOut}
                label="Log out"
                expanded
                mobile
                onClick={() => {
                  onMobileClose?.();
                  onLogout();
                }}
              />
            </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function SectionTitle({
  title,
  expanded,
}: {
  title: string;
  expanded: boolean;
}) {
  return (
    <div className="mb-1.5 flex h-5 items-center px-3">
      {!expanded ? (
        <div className="h-px w-full bg-[var(--color-hairline)]" />
      ) : (
        <span className="whitespace-nowrap font-mono text-[10.5px] font-medium uppercase tracking-wider text-[var(--color-smoke)]">
          {title}
        </span>
      )}
    </div>
  );
}

function NavItem({
  icon: Icon,
  label,
  active,
  expanded,
  mobile,
  onClick,
}: {
  icon: NavIcon;
  label: string;
  active?: boolean;
  expanded: boolean;
  mobile?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={expanded ? undefined : label}
      className={
        "flex items-center rounded-full text-[14px] leading-5 transition-colors motion-reduce:transition-none " +
        (expanded
          ? (mobile ? "h-10 " : "h-9 ") + "w-full gap-2.5 px-3 text-left "
          : "mx-auto size-9 justify-center ") +
        (active
          ? "bg-[var(--brand-soft)] font-medium text-[var(--color-obsidian)]"
          : "font-normal text-[var(--color-graphite)] hover:bg-[var(--color-whisper)] hover:text-[var(--color-obsidian)]")
      }
    >
      <Icon
        size={16}
        strokeWidth={active ? 2 : 1.75}
        className={
          "shrink-0 " +
          (active ? "text-[var(--brand)]" : "text-[var(--color-graphite)]")
        }
      />
      {expanded && <span className="truncate">{label}</span>}
    </button>
  );
}
