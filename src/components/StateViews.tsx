import React from "react";

export function LoadingState({ message = "Memuat data ruang bersama..." }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center"
    >
      <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--positive)]" />
      <p className="text-sm font-medium text-[var(--text-secondary)]">{message}</p>
    </div>
  );
}

export function ErrorState({
  title = "Data belum dapat dimuat",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-[var(--negative)]/40 bg-[var(--negative-bg)] p-6 text-[var(--text-primary)]"
    >
      <h2 className="text-base font-semibold text-[var(--negative)]">{title}</h2>
      <p className="mt-1.5 text-sm text-[var(--text-primary)]">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
        >
          Muat Ulang Data
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/60 px-6 py-8 text-center">
      <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">{description}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
