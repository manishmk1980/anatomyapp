"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Info } from "lucide-react";

type PopoverRegistry = {
  openId: string | null;
  setOpenId: (id: string | null) => void;
};

const PopoverContext = createContext<PopoverRegistry | null>(null);

/** Ensures only one test-info popover is open at a time within a form. */
export function InfoPopoverProvider({ children }: { children: ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <PopoverContext.Provider value={{ openId, setOpenId }}>{children}</PopoverContext.Provider>
  );
}

type InfoPopoverProps = {
  id: string;
  title: string;
  body: string;
  sectionLabel?: string;
};

export function InfoPopover({ id, title, body, sectionLabel = "What this test relates to" }: InfoPopoverProps) {
  const registry = useContext(PopoverContext);
  const localId = useId();
  const popoverId = `${localId}-${id}`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const hoverTimer = useRef<number | null>(null);
  const open = registry?.openId === popoverId;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!registry) return;
      registry.setOpenId(next ? popoverId : null);
    },
    [registry, popoverId],
  );

  const clearHoverTimer = () => {
    if (hoverTimer.current !== null) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open, setOpen]);

  useEffect(() => () => clearHoverTimer(), []);

  const canHover = typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  return (
    <span className="info-popover-root">
      <button
        ref={triggerRef}
        type="button"
        className="info-popover-trigger"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={`About ${title}`}
        onClick={() => setOpen(!open)}
        onFocus={() => {
          if (canHover) setOpen(true);
        }}
        onBlur={(event) => {
          if (!canHover) return;
          const next = event.relatedTarget as Node | null;
          if (panelRef.current?.contains(next) || triggerRef.current?.contains(next)) return;
          setOpen(false);
        }}
        onMouseEnter={() => {
          if (!canHover) return;
          clearHoverTimer();
          hoverTimer.current = window.setTimeout(() => setOpen(true), 120);
        }}
        onMouseLeave={() => {
          if (!canHover) return;
          clearHoverTimer();
          hoverTimer.current = window.setTimeout(() => setOpen(false), 120);
        }}
      >
        <Info size={15} aria-hidden />
      </button>
      {open && (
        <div
          ref={panelRef}
          id={popoverId}
          role="dialog"
          aria-label={`About ${title}`}
          className="info-popover-panel"
          onMouseEnter={() => canHover && clearHoverTimer()}
          onMouseLeave={() => {
            if (!canHover) return;
            clearHoverTimer();
            hoverTimer.current = window.setTimeout(() => setOpen(false), 120);
          }}
        >
          <p className="info-popover-kicker">{sectionLabel}</p>
          <strong className="info-popover-title">{title}</strong>
          <p className="info-popover-body">{body}</p>
        </div>
      )}
    </span>
  );
}
