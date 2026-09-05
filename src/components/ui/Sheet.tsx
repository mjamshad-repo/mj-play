"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

/**
 * Bottom sheet. Uses <dialog> for the free focus trap, inert background, and
 * Escape handling — reimplementing those by hand is where accessibility bugs live.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // Backdrop clicks land on the dialog element itself, not its children.
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "bg-surface text-ink rounded-sheet fixed bottom-0 left-0 m-0 w-full max-w-lg p-0",
        "backdrop:bg-black/45 sm:bottom-auto sm:left-1/2 sm:top-1/2",
        "sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl",
        className,
      )}
    >
      <div className="flex flex-col gap-4 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-ink-faint hover:bg-surface-sunken hover:text-ink -mr-2 flex h-9 w-9 items-center justify-center rounded-full transition"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
