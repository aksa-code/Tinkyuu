"use client";

import React from "react";
import { ModalDialog } from "@/components/ModalDialog";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  pendingLabel?: string;
  pending?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  pendingLabel = "Memproses...",
  pending = false,
  error,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={title}
      subtitle="Tindakan ini tidak bisa dibatalkan."
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-3 text-sm text-[var(--negative)]">
          {description}
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]"
          >
            {error}
          </p>
        ) : null}

        <div className="flex gap-2.5 justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)] disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--negative)] px-4 text-sm font-semibold text-[var(--negative-ink)] disabled:opacity-60"
          >
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
