"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

type LiverReportDialogProps = {
  open: boolean;
  onClose: () => void;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  titleId: string;
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.closest("[aria-hidden='true']"),
  );
}

export function LiverReportDialog({
  open,
  onClose,
  returnFocusRef,
  titleId,
  header,
  footer,
  children,
}: LiverReportDialogProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const backdropId = useId();

  useEffect(() => {
    if (!open || !dialogRef.current) return;

    const root = dialogRef.current;
    const focusReturnTarget = returnFocusRef?.current ?? null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusInitial = () => {
      const title = root.querySelector<HTMLElement>(`#${CSS.escape(titleId)}`);
      const focusable = getFocusableElements(root);
      const firstField = root.querySelector<HTMLElement>(
        "input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
      );
      (title ?? closeRef.current ?? firstField ?? focusable[0])?.focus();
    };

    const timer = window.setTimeout(focusInitial, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = getFocusableElements(root);
      if (!focusable.length) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!active || !root.contains(active) || active === first) {
          event.preventDefault();
          last.focus();
        }
        return;
      }

      if (!active || !root.contains(active) || active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as Node | null;
      if (!target || root.contains(target)) return;
      event.stopPropagation();
      const focusable = getFocusableElements(root);
      focusable[0]?.focus();
    };

    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusin", onFocusIn, true);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
      focusReturnTarget?.focus();
    };
  }, [open, onClose, returnFocusRef, titleId]);

  if (!open) return null;

  return (
    <div
      className="liver-report-dialog-backdrop"
      role="presentation"
      id={backdropId}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="liver-report-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="liver-report-dialog-header">
          {header}
          <button
            ref={closeRef}
            type="button"
            className="liver-report-dialog-close"
            onClick={onClose}
            aria-label="Close liver report dialog"
          >
            <X size={18} aria-hidden />
          </button>
        </header>
        <div className="liver-report-dialog-body">{children}</div>
        <footer className="liver-report-dialog-footer">{footer}</footer>
      </section>
    </div>
  );
}
