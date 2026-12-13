import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Menu, PanelLeft } from "lucide-react";
import { GlassIconButton } from "../lumina/GlassPrimitives";

export type WorkbenchHeaderProps = {
  rootLabel?: string;
  title: string;
  subtitle?: string;
  secondaryToggleLabel?: string;
  secondaryOpen?: boolean;
  onToggleSecondary?: () => void;
  actions?: ReactNode;
};

export type RailContextValue = {
  expanded: boolean;
  toggleExpanded: () => void;
  closeMobileNav: () => void;
};

type HeaderSlotContextValue = {
  slotEl: HTMLDivElement | null;
};

const HeaderSlotContext = createContext<HeaderSlotContextValue>({ slotEl: null });

/**
 * Portals contextual top-bar actions from the active workspace page into the
 * global 60px Porcelain header without prop drilling through AccountWorkspace.
 */
export function WorkbenchHeaderActions({ children }: { children: ReactNode }) {
  const { slotEl } = useContext(HeaderSlotContext);
  if (!slotEl) return null;
  return createPortal(children, slotEl);
}

/**
 * Edge-to-edge 100dvh three-region workspace shell following pythc/agent-hub:
 * 64px collapsed icon-first rail (expandable to 208px) + optional secondary list column
 * + sticky 60px top header + flexible scrollable canvas.
 */
export default function WorkbenchShell({
  nav,
  secondarySidebar,
  secondaryWidthPx = 0,
  header,
  children,
}: {
  nav: (ctx: RailContextValue) => ReactNode;
  secondarySidebar?: ReactNode;
  secondaryWidthPx?: number;
  header: WorkbenchHeaderProps;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [actionsEl, setActionsEl] = useState<HTMLDivElement | null>(null);

  const toggleExpanded = useCallback(() => setExpanded((v) => !v), []);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 800px)");
    const onMqChange = () => {
      if (!mq.matches) setMobileNavOpen(false);
    };
    mq.addEventListener("change", onMqChange);
    return () => mq.removeEventListener("change", onMqChange);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileNavOpen]);

  const shellClasses = [
    "chat-shell",
    secondarySidebar ? "has-secondary" : "",
    expanded ? "functions-expanded" : "",
    mobileNavOpen ? "mobile-nav-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <HeaderSlotContext.Provider value={{ slotEl: actionsEl }}>
      <div
        className={shellClasses}
        style={{ "--conversation-width": `${secondarySidebar ? secondaryWidthPx : 0}px` } as React.CSSProperties}
      >
        {nav({ expanded, toggleExpanded, closeMobileNav })}

        {secondarySidebar ? (
          <div className="chat-shell-secondary">{secondarySidebar}</div>
        ) : null}

        <div className="chat-main">
          <header className="chat-header">
            <div className="chat-header-left">
              <button
                type="button"
                className="mobile-menu"
                aria-label={mobileNavOpen ? "关闭导航菜单" : "打开导航菜单"}
                aria-expanded={mobileNavOpen}
                onClick={() => setMobileNavOpen((v) => !v)}
              >
                <Menu size={17} />
              </button>

              {header.onToggleSecondary ? (
                <GlassIconButton
                  label={header.secondaryToggleLabel || "切换次级栏"}
                  tone="quiet"
                  aria-pressed={header.secondaryOpen}
                  onClick={header.onToggleSecondary}
                >
                  <PanelLeft size={16} />
                </GlassIconButton>
              ) : null}

              <div className="chat-breadcrumb">
                <span className="chat-breadcrumb-root">{header.rootLabel || "孔明职配"}</span>
                <span className="chat-breadcrumb-sep" aria-hidden="true">/</span>
                <h1>{header.title}</h1>
                {header.subtitle ? <span className="chat-breadcrumb-sub">{header.subtitle}</span> : null}
              </div>
            </div>

            <div className="chat-header-actions" ref={setActionsEl}>
              {header.actions}
            </div>
          </header>

          <main className="workspace-body-viewport">{children}</main>
        </div>

        <div className="nav-scrim" aria-hidden="true" onClick={closeMobileNav} />
      </div>
    </HeaderSlotContext.Provider>
  );
}
