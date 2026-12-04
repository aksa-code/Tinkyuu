"use client";

import React, { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PlusIcon } from "@/components/Icons";
import { ModalDialog } from "@/components/ModalDialog";
import { EmptyState } from "@/components/StateViews";
import { formatDisplayDate, formatIDR, getTodayISO, sanitizeAmountInput } from "@/lib/format";
import type { Goal, GoalEntry } from "@/types/tinkyu";

interface GoalsViewProps {
  goals: Goal[];
  goalEntries: GoalEntry[];
  hideAmounts: boolean;
  createOpenExternal: boolean;
  onCloseCreateExternal: () => void;
  onRefresh: () => Promise<void>;
}

export function GoalsView({
  goals,
  goalEntries,
  hideAmounts,
  createOpenExternal,
  onCloseCreateExternal,
  onRefresh,
}: GoalsViewProps) {
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [title, setTitle] = useState("");
  const [targetRaw, setTargetRaw] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [note, setNote] = useState("");
  const [submittingGoal, setSubmittingGoal] = useState(false);
  const [deletingGoal, setDeletingGoal] = useState(false);
  const [goalError, setGoalError] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const [entryGoal, setEntryGoal] = useState<Goal | null>(null);
  const [entryType, setEntryType] = useState<"deposit" | "withdraw">("deposit");
  const [entryAmountRaw, setEntryAmountRaw] = useState("");
  const [entryDate, setEntryDate] = useState(getTodayISO());
  const [entryNote, setEntryNote] = useState("");
  const [submittingEntry, setSubmittingEntry] = useState(false);
  const [entryError, setEntryError] = useState("");

  const isCreateModalOpen = goalModalOpen || createOpenExternal;

  const closeGoalModal = () => {
    setGoalModalOpen(false);
    onCloseCreateExternal();
    setEditingGoal(null);
    setGoalError("");
  };

  const openCreateGoal = () => {
    setEditingGoal(null);
    setTitle("");
    setTargetRaw("");
    setTargetDate("");
    setNote("");
    setGoalError("");
    setGoalModalOpen(true);
  };

  const openEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setTargetRaw(String(goal.target_amount));
    setTargetDate(goal.target_date ?? "");
    setNote(goal.note ?? "");
    setGoalError("");
    setGoalModalOpen(true);
  };

  const openEntryModal = (goal: Goal, mode: "deposit" | "withdraw") => {
    setEntryGoal(goal);
    setEntryType(mode);
    setEntryAmountRaw("");
    setEntryDate(getTodayISO());
    setEntryNote("");
    setEntryError("");
  };

  const totalCollected = goals.reduce((sum, g) => sum + g.current_amount, 0);
  const totalTarget = goals.reduce((sum, g) => sum + g.target_amount, 0);
  const completedCount = goals.filter((g) => g.status === "completed").length;
  const deleteEntryCount = editingGoal
    ? goalEntries.filter((entry) => entry.goal_id === editingGoal.id).length
    : 0;

  const targetNumeric = sanitizeAmountInput(targetRaw);
  const entryNumeric = sanitizeAmountInput(entryAmountRaw);

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setGoalError("");

    if (!title.trim()) {
      setGoalError("Nama goal bersama wajib diisi.");
      return;
    }
    if (targetNumeric <= 0) {
      setGoalError("Target dana harus lebih dari Rp 0.");
      return;
    }

    setSubmittingGoal(true);
    try {
      const url = editingGoal ? `/api/goals/${editingGoal.id}` : "/api/goals";
      const method = editingGoal ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          target_amount: targetNumeric,
          target_date: targetDate || null,
          note: note.trim(),
        }),
      });

      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setGoalError(data.message || "Gagal menyimpan goal.");
        return;
      }

      await onRefresh();
      closeGoalModal();
    } catch {
      setGoalError("Koneksi bermasalah saat menyimpan goal.");
    } finally {
      setSubmittingGoal(false);
    }
  };

  const handleDeleteGoal = async () => {
    if (!editingGoal) return;
    setDeletingGoal(true);
    setGoalError("");
    try {
      const res = await fetch(`/api/goals/${editingGoal.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setGoalError(data.message || "Gagal menghapus goal.");
        return;
      }
      await onRefresh();
      setDeleteConfirmOpen(false);
      closeGoalModal();
    } catch {
      setGoalError("Koneksi bermasalah saat menghapus goal.");
    } finally {
      setDeletingGoal(false);
    }
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryGoal) return;
    setEntryError("");

    if (entryNumeric <= 0) {
      setEntryError("Nominal mutasi harus lebih dari Rp 0.");
      return;
    }

    setSubmittingEntry(true);
    try {
      const res = await fetch(`/api/goals/${entryGoal.id}/entries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entry_type: entryType,
          amount: entryNumeric,
          occurred_at: entryDate,
          note: entryNote.trim(),
        }),
      });

      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setEntryError(data.message || "Gagal mencatat mutasi goal.");
        return;
      }

      await onRefresh();
      setEntryGoal(null);
    } catch {
      setEntryError("Koneksi bermasalah saat mencatat mutasi goal.");
    } finally {
      setSubmittingEntry(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Goals Bersama
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Rencanakan target tabungan bersama dan catat perkembangan setoran secara terbuka.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateGoal}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] sm:w-auto"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Buat Goal Baru</span>
        </button>
      </header>

      <section aria-label="Ringkasan goals" className="grid grid-cols-3 gap-2 @md:gap-3">
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
          <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Total Dana Terkumpul</p>
          <p className="mt-1 text-sm font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--positive)] @md:mt-1 @md:text-lg">
            {hideAmounts ? "Rp •••••" : formatIDR(totalCollected)}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
          <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Total Target Bersama</p>
          <p className="mt-1 text-sm font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--text-primary)] @md:mt-1 @md:text-lg">
            {hideAmounts ? "Rp •••••" : formatIDR(totalTarget)}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
          <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Status Goals</p>
          <p className="mt-1 text-sm font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--text-primary)] @md:mt-1 @md:text-lg">
            {completedCount} tercapai dari {goals.length}
          </p>
        </div>
      </section>

      {goals.length === 0 ? (
        <EmptyState
          title="Belum ada goal bersama"
          description="Buat target keuangan bersama pertama Anda, misalnya dana darurat, renovasi, atau liburan."
          actionLabel="Buat Goal Pertama"
          onAction={openCreateGoal}
        />
      ) : (
        <section aria-label="Daftar goals bersama" className="grid grid-cols-1 gap-4 sm:grid-cols-2 @4xl:grid-cols-3">
          {goals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.current_amount / goal.target_amount) * 100));
            const remaining = Math.max(0, goal.target_amount - goal.current_amount);
            const recentEntries = goalEntries.filter((e) => e.goal_id === goal.id).slice(0, 3);

            return (
              <article
                key={goal.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-[var(--text-primary)]">{goal.title}</h2>
                      {goal.note ? (
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{goal.note}</p>
                      ) : null}
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${
                        goal.status === "completed"
                          ? "bg-[var(--positive-bg)] text-[var(--positive)]"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {goal.status === "completed" ? "Tercapai" : `${pct}%`}
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--positive)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {hideAmounts ? "Rp •••" : formatIDR(goal.current_amount)} /{" "}
                        {hideAmounts ? "Rp •••" : formatIDR(goal.target_amount)}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {goal.status === "completed"
                          ? "Target terpenuhi"
                          : `Kurang ${hideAmounts ? "Rp •••" : formatIDR(remaining)}`}
                      </span>
                    </div>
                    {goal.target_date ? (
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Target waktu: {formatDisplayDate(goal.target_date)}
                      </p>
                    ) : null}
                  </div>

                  {recentEntries.length > 0 ? (
                    <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                      <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">
                        Mutasi Terakhir
                      </p>
                      <ul className="space-y-1.5 text-xs">
                        {recentEntries.map((entry) => (
                          <li key={entry.id} className="flex items-center justify-between gap-2">
                            <span className="truncate text-[var(--text-secondary)]">
                              {formatDisplayDate(entry.occurred_at)}
                              {entry.note ? ` · ${entry.note}` : ""}
                            </span>
                            <span
                              className={`shrink-0 font-semibold tabular-nums ${
                                entry.entry_type === "deposit"
                                  ? "text-[var(--positive)]"
                                  : "text-[var(--negative)]"
                              }`}
                            >
                              {hideAmounts
                                ? "•••"
                                : `${entry.entry_type === "deposit" ? "+" : "-"} ${formatIDR(entry.amount)}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEntryModal(goal, "deposit")}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[var(--accent-lime)] px-3.5 text-xs font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)]"
                  >
                    + Setor Dana
                  </button>
                  <button
                    type="button"
                    onClick={() => openEntryModal(goal, "withdraw")}
                    disabled={goal.current_amount <= 0}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
                  >
                    Tarik
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditGoal(goal)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Ubah
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <ModalDialog
        open={isCreateModalOpen}
        onClose={closeGoalModal}
        title={editingGoal ? `Ubah Goal: ${editingGoal.title}` : "Buat Goal Bersama Baru"}
        subtitle="Tetapkan target dana yang ingin dicapai bersama."
      >
        <form onSubmit={handleSaveGoal} className="space-y-4" noValidate>
          <div>
            <label htmlFor="goal-title" className="block text-sm font-medium text-[var(--text-primary)]">
              Nama Goal
            </label>
            <input
              id="goal-title"
              type="text"
              maxLength={60}
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (goalError) setGoalError("");
              }}
              placeholder="Contoh: Dana Darurat Rumah Tangga"
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
              required
            />
          </div>

          <div>
            <label htmlFor="goal-target" className="block text-sm font-medium text-[var(--text-primary)]">
              Target Dana (IDR)
            </label>
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 focus-within:ring-2 focus-within:ring-[var(--focus-ring)]">
              <span className="text-sm font-bold text-[var(--text-secondary)]">Rp</span>
              <input
                id="goal-target"
                type="text"
                inputMode="numeric"
                value={targetNumeric > 0 ? targetNumeric.toLocaleString("id-ID") : ""}
                onChange={(e) => {
                  setTargetRaw(e.target.value);
                  if (goalError) setGoalError("");
                }}
                placeholder="0"
                className="w-full min-h-[48px] bg-transparent tabular-nums text-[var(--text-primary)] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="goal-date" className="block text-sm font-medium text-[var(--text-primary)]">
              Target Tanggal (opsional)
            </label>
            <input
              id="goal-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="goal-note" className="block text-sm font-medium text-[var(--text-primary)]">
              Catatan (opsional)
            </label>
            <input
              id="goal-note"
              type="text"
              maxLength={160}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Disisihkan rutin tiap awal bulan"
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
            />
          </div>

          {goalError ? (
            <p role="alert" className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]">
              {goalError}
            </p>
          ) : null}

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
            {editingGoal ? (
              <button
                type="button"
                onClick={() => {
                  setGoalError("");
                  setDeleteConfirmOpen(true);
                }}
                disabled={deletingGoal || submittingGoal}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--negative)]/40 bg-[var(--negative-bg)] px-4 text-sm font-semibold text-[var(--negative)] disabled:opacity-60"
              >
                {deletingGoal ? "Menghapus..." : "Hapus Goal"}
              </button>
            ) : null}
            <button
              type="submit"
              disabled={submittingGoal || deletingGoal}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] disabled:opacity-60"
            >
              {submittingGoal ? "Menyimpan..." : "Simpan Goal"}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => void handleDeleteGoal()}
        title={`Hapus Goal: ${editingGoal?.title ?? ""}`}
        confirmLabel="Ya, Hapus Goal"
        pendingLabel="Menghapus..."
        pending={deletingGoal}
        error={goalError}
        description={
          <>
            Goal ini akan dihapus permanen, termasuk {deleteEntryCount} catatan setoran dan
            penarikan yang terkait.
          </>
        }
      />

      <ModalDialog
        open={Boolean(entryGoal)}
        onClose={() => setEntryGoal(null)}
        title={
          entryGoal
            ? `${entryType === "deposit" ? "Setor ke" : "Tarik dari"}: ${entryGoal.title}`
            : "Mutasi Goal"
        }
        subtitle="Catat perubahan dana untuk goal bersama ini."
      >
        <form onSubmit={handleSaveEntry} className="space-y-4" noValidate>
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--bg-subtle)] p-1.5">
            <button
              type="button"
              onClick={() => setEntryType("deposit")}
              aria-pressed={entryType === "deposit"}
              className={`min-h-[44px] rounded-xl text-sm font-semibold ${
                entryType === "deposit"
                  ? "bg-[var(--accent-lime)] text-[var(--accent-lime-ink)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              + Setor Dana
            </button>
            <button
              type="button"
              onClick={() => setEntryType("withdraw")}
              aria-pressed={entryType === "withdraw"}
              className={`min-h-[44px] rounded-xl text-sm font-semibold ${
                entryType === "withdraw"
                  ? "bg-[var(--accent-lime)] text-[var(--accent-lime-ink)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              - Tarik Dana
            </button>
          </div>

          <div>
            <label htmlFor="entry-amount" className="block text-sm font-medium text-[var(--text-primary)]">
              Nominal (IDR)
            </label>
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 focus-within:ring-2 focus-within:ring-[var(--focus-ring)]">
              <span className="text-sm font-bold text-[var(--text-secondary)]">Rp</span>
              <input
                id="entry-amount"
                type="text"
                inputMode="numeric"
                autoFocus
                value={entryNumeric > 0 ? entryNumeric.toLocaleString("id-ID") : ""}
                onChange={(e) => {
                  setEntryAmountRaw(e.target.value);
                  if (entryError) setEntryError("");
                }}
                placeholder="0"
                className="w-full min-h-[48px] bg-transparent tabular-nums text-[var(--text-primary)] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="entry-date" className="block text-sm font-medium text-[var(--text-primary)]">
              Tanggal
            </label>
            <input
              id="entry-date"
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
              required
            />
          </div>

          <div>
            <label htmlFor="entry-note" className="block text-sm font-medium text-[var(--text-primary)]">
              Catatan (opsional)
            </label>
            <input
              id="entry-note"
              type="text"
              maxLength={160}
              value={entryNote}
              onChange={(e) => setEntryNote(e.target.value)}
              placeholder="Contoh: Setoran awal bulan"
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
            />
          </div>

          {entryError ? (
            <p role="alert" className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]">
              {entryError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submittingEntry}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] disabled:opacity-60"
          >
            {submittingEntry ? "Menyimpan..." : "Simpan Mutasi Goal"}
          </button>
        </form>
      </ModalDialog>
    </div>
  );
}
