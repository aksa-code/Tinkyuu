"use client";

import React, { useMemo, useState } from "react";
import { CategoryPresetChips } from "@/components/CategoryPresetChips";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CategoryGlyph, PlusIcon, TrashIcon } from "@/components/Icons";
import {
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  isDefaultCategory,
} from "@/lib/categories";
import { readableInkFor } from "@/lib/color";
import { ModalDialog } from "@/components/ModalDialog";
import { EmptyState } from "@/components/StateViews";
import {
  formatIDR,
  getBudgetCycle,
  isDateInRange,
  sanitizeAmountInput,
} from "@/lib/format";
import type {
  Category,
  CategoryIconKey,
  CategoryKind,
  SharedTransaction,
  Workspace,
} from "@/types/tinkyu";

interface BudgetsViewProps {
  workspace: Workspace;
  categories: Category[];
  transactions: SharedTransaction[];
  hideAmounts: boolean;
  onRefresh: () => Promise<void>;
}

export function BudgetsView({
  workspace,
  categories,
  transactions,
  hideAmounts,
  onRefresh,
}: BudgetsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [kindTab, setKindTab] = useState<CategoryKind>("expense");
  const [editing, setEditing] = useState<Category | null>(null);
  const [kind, setKind] = useState<CategoryKind>("expense");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<CategoryIconKey>("food");
  const [color, setColor] = useState("#15803D");
  const [limitRaw, setLimitRaw] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const currentCycle = getBudgetCycle(workspace.cycle_start_day, 0);

  const spentByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== "expense" || !tx.category_id) continue;
      if (!isDateInRange(tx.occurred_at, currentCycle.startDate, currentCycle.endDate)) continue;
      map.set(tx.category_id, (map.get(tx.category_id) ?? 0) + tx.amount);
    }
    return map;
  }, [transactions, currentCycle]);

  const receivedByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== "income" || !tx.category_id) continue;
      if (!isDateInRange(tx.occurred_at, currentCycle.startDate, currentCycle.endDate)) continue;
      map.set(tx.category_id, (map.get(tx.category_id) ?? 0) + tx.amount);
    }
    return map;
  }, [transactions, currentCycle]);

  const visibleCategories = useMemo(
    () => categories.filter((cat) => cat.kind === kindTab),
    [categories, kindTab]
  );

  const linkedTransactionCount = deleteTarget
    ? transactions.filter((tx) => tx.category_id === deleteTarget.id).length
    : 0;

  const summary = useMemo(() => {
    const expenseCategories = categories.filter((cat) => cat.kind === "expense");
    const totalLimit = expenseCategories.reduce((sum, c) => sum + c.monthly_limit, 0);
    const totalSpent = expenseCategories.reduce(
      (sum, c) => sum + (spentByCategory.get(c.id) ?? 0),
      0
    );
    return {
      totalLimit,
      totalSpent,
      remaining: totalLimit - totalSpent,
    };
  }, [categories, spentByCategory]);

  const incomeSummary = useMemo(() => {
    let total = 0;
    let count = 0;
    for (const tx of transactions) {
      if (tx.type !== "income") continue;
      if (!isDateInRange(tx.occurred_at, currentCycle.startDate, currentCycle.endDate)) continue;
      total += tx.amount;
      count += 1;
    }
    return { total, count };
  }, [transactions, currentCycle]);

  const openCreate = () => {
    setEditing(null);
    setKind(kindTab);
    setName("");
    setIcon("food");
    setColor("#15803D");
    setLimitRaw("");
    setErrorMsg("");
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setKind(cat.kind);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setLimitRaw(cat.monthly_limit > 0 ? String(cat.monthly_limit) : "");
    setErrorMsg("");
    setModalOpen(true);
  };

  const numericLimit = sanitizeAmountInput(limitRaw);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!name.trim()) {
      setErrorMsg("Nama kategori wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editing ? `/api/categories/${editing.id}` : "/api/categories";
      const method = editing ? "PATCH" : "POST";

      const payload: Record<string, unknown> = {
        name: name.trim(),
        icon,
        color,
        monthly_limit: kind === "income" ? 0 : numericLimit,
      };
      if (!editing) payload.kind = kind;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setErrorMsg(data.message || "Gagal menyimpan kategori.");
        return;
      }

      await onRefresh();
      setModalOpen(false);
    } catch {
      setErrorMsg("Terjadi kesalahan koneksi saat menyimpan kategori.");
    } finally {
      setSubmitting(false);
    }
  };

  const requestDelete = (category: Category) => {
    if (isDefaultCategory(category)) return;
    setErrorMsg("");
    setDeleteTarget(category);
    setDeleteConfirmOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/categories/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setErrorMsg(data.message || "Gagal menghapus kategori.");
        return;
      }
      await onRefresh();
      setDeleteConfirmOpen(false);
      setDeleteTarget(null);
      setEditing(null);
      setModalOpen(false);
    } catch {
      setErrorMsg("Terjadi kesalahan koneksi saat menghapus kategori.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Kategori & Batas Anggaran
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Kelola kategori pengeluaran beserta batasnya, sekaligus kategori pemasukan bersama.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] sm:w-auto"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Tambah Kategori</span>
        </button>
      </header>

      <div className="inline-flex w-full sm:w-auto rounded-2xl bg-[var(--bg-subtle)] p-1.5" role="tablist" aria-label="Jenis kategori">
        {(
          [
            { value: "expense" as const, label: "Pengeluaran" },
            { value: "income" as const, label: "Pemasukan" },
          ]
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={kindTab === tab.value}
            onClick={() => setKindTab(tab.value)}
            className={`min-h-[44px] flex-1 sm:flex-none rounded-xl px-5 text-sm font-semibold transition-colors ${
              kindTab === tab.value
                ? "bg-[var(--accent-lime)] text-[var(--accent-lime-ink)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {kindTab === "expense" ? (
        <section aria-label="Ringkasan total batas anggaran" className="grid grid-cols-3 gap-2 @md:gap-3">
          <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
            <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Total Batas Siklus Ini</p>
            <p className="mt-1 text-sm font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--text-primary)] @md:mt-1 @md:text-lg">
              {hideAmounts ? "Rp •••••" : formatIDR(summary.totalLimit)}
            </p>
          </div>
          <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
            <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Sudah Terpakai</p>
            <p className="mt-1 text-sm font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--negative)] @md:mt-1 @md:text-lg">
              {hideAmounts ? "Rp •••••" : formatIDR(summary.totalSpent)}
            </p>
          </div>
          <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
            <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Sisa Anggaran</p>
            <p
              className={`mt-1 text-sm font-bold leading-tight tabular-nums [overflow-wrap:anywhere] @md:mt-1 @md:text-lg ${
                summary.remaining < 0 ? "text-[var(--negative)]" : "text-[var(--positive)]"
              }`}
            >
              {hideAmounts ? "Rp •••••" : formatIDR(summary.remaining)}
            </p>
          </div>
        </section>
      ) : (
        <section aria-label="Ringkasan pemasukan" className="grid grid-cols-3 gap-2 @md:gap-3">
          <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
            <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Pemasukan Siklus Ini</p>
            <p className="mt-1 text-sm font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--positive)] @md:mt-1 @md:text-lg">
              {hideAmounts ? "Rp •••••" : formatIDR(incomeSummary.total)}
            </p>
          </div>
          <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
            <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Transaksi Pemasukan</p>
            <p className="mt-1 text-sm font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--text-primary)] @md:mt-1 @md:text-lg">
              {incomeSummary.count}
            </p>
          </div>
          <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
            <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Kategori Pemasukan</p>
            <p className="mt-1 text-sm font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--text-primary)] @md:mt-1 @md:text-lg">
              {visibleCategories.length}
            </p>
          </div>
        </section>
      )}

      {visibleCategories.length === 0 ? (
        <EmptyState
          title={kindTab === "income" ? "Belum ada kategori pemasukan" : "Belum ada kategori anggaran"}
          description={
            kindTab === "income"
              ? "Buat kategori pemasukan seperti gaji atau bonus agar catatan masuk lebih rapi."
              : "Buat kategori pertama agar Anda berdua bisa memantau batas pengeluaran tiap pos."
          }
          actionLabel="Tambah Kategori Pertama"
          onAction={openCreate}
        />
      ) : (
        <section aria-label="Daftar kategori anggaran" className="grid grid-cols-1 gap-4 sm:grid-cols-2 @4xl:grid-cols-3">
          {visibleCategories.map((cat) => {
            const spent = spentByCategory.get(cat.id) ?? 0;
            const received = receivedByCategory.get(cat.id) ?? 0;
            const hasLimit = cat.monthly_limit > 0;
            const ratio = hasLimit ? spent / cat.monthly_limit : 0;
            const pct = hasLimit ? Math.min(100, Math.round(ratio * 100)) : 0;

            let statusLabel = "Batas belum diatur";
            let statusClass = "bg-[var(--bg-subtle)] text-[var(--text-secondary)]";
            let barColor = "var(--positive)";

            if (kindTab === "income") {
              statusLabel = "Pemasukan";
              statusClass = "bg-[var(--positive-bg)] text-[var(--positive)]";
            } else if (hasLimit) {
              if (ratio > 1) {
                statusLabel = "Melebihi batas";
                statusClass = "bg-[var(--negative-bg)] text-[var(--negative)]";
                barColor = "var(--negative)";
              } else if (ratio >= 0.8) {
                statusLabel = "Mendekati batas";
                statusClass = "bg-[var(--warning-bg)] text-[var(--warning)]";
                barColor = "var(--warning)";
              } else {
                statusLabel = "Aman";
                statusClass = "bg-[var(--positive-bg)] text-[var(--positive)]";
                barColor = "var(--positive)";
              }
            }

            return (
              <article
                key={cat.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: cat.color, color: readableInkFor(cat.color) }}
                    >
                      <CategoryGlyph icon={cat.icon} className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">
                        {cat.name}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${statusClass}`}>
                          {statusLabel}
                        </span>
                        {isDefaultCategory(cat) ? (
                          <span className="inline-block rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                            Bawaan
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {!isDefaultCategory(cat) ? (
                      <button
                        type="button"
                        onClick={() => requestDelete(cat)}
                        aria-label={`Hapus kategori ${cat.name}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--negative)]/40 bg-[var(--negative-bg)] text-[var(--negative)] hover:bg-[var(--negative-bg)]/80"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                    >
                      Atur
                    </button>
                  </div>
                </div>

                {kindTab === "income" ? (
                  <p className="mt-4 text-xs tabular-nums text-[var(--text-secondary)]">
                    Diterima siklus ini: {hideAmounts ? "Rp •••" : formatIDR(received)}
                  </p>
                ) : (
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs tabular-nums text-[var(--text-secondary)]">
                      <span>Terpakai: {hideAmounts ? "Rp •••" : formatIDR(spent)}</span>
                      <span>
                        {hasLimit ? `Batas: ${hideAmounts ? "Rp •••" : formatIDR(cat.monthly_limit)}` : "Tanpa batas"}
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${hasLimit ? pct : 0}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Atur Kategori: ${editing.name}` : "Tambah Kategori Bersama"}
        subtitle={
          kind === "income"
            ? "Kategori pemasukan dipakai untuk merapikan catatan uang masuk."
            : "Tentukan nama kategori dan batas pengeluaran per siklus anggaran."
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {editing ? (
            <p className="inline-flex rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
              Jenis: {kind === "income" ? "Pemasukan" : "Pengeluaran"}
            </p>
          ) : (
            <div>
              <span className="block text-sm font-medium text-[var(--text-primary)]">Jenis Kategori</span>
              <div className="mt-2 grid grid-cols-2 gap-2 rounded-2xl bg-[var(--bg-subtle)] p-1.5">
                {(
                  [
                    { value: "expense" as const, label: "Pengeluaran" },
                    { value: "income" as const, label: "Pemasukan" },
                  ]
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setKind(opt.value)}
                    aria-pressed={kind === opt.value}
                    className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                      kind === opt.value
                        ? "bg-[var(--accent-lime)] text-[var(--accent-lime-ink)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!editing ? (
            <CategoryPresetChips
              kind={kind}
              categories={categories}
              onPick={(preset) => {
                setName(preset.name);
                setIcon(preset.icon);
                setColor(preset.color);
                if (errorMsg) setErrorMsg("");
              }}
            />
          ) : null}

          <div>
            <label htmlFor="cat-name" className="block text-sm font-medium text-[var(--text-primary)]">
              Nama Kategori
            </label>
            <input
              id="cat-name"
              type="text"
              maxLength={40}
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMsg) setErrorMsg("");
              }}
              placeholder={kind === "income" ? "Contoh: Gaji" : "Contoh: Kebutuhan Dapur"}
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
              required
            />
          </div>

          {kind === "expense" ? (
            <div>
              <label htmlFor="cat-limit" className="block text-sm font-medium text-[var(--text-primary)]">
                Batas Anggaran per Siklus (IDR)
              </label>
              <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 focus-within:ring-2 focus-within:ring-[var(--focus-ring)]">
                <span className="text-sm font-bold text-[var(--text-secondary)]">Rp</span>
                <input
                  id="cat-limit"
                  type="text"
                  inputMode="numeric"
                  value={numericLimit > 0 ? numericLimit.toLocaleString("id-ID") : ""}
                  onChange={(e) => setLimitRaw(e.target.value)}
                  placeholder="0 (kosongkan jika tanpa batas)"
                  className="w-full min-h-[48px] bg-transparent tabular-nums text-[var(--text-primary)] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <p className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
              Kategori pemasukan tidak memakai batas anggaran. Anda tetap bisa melihat total uang
              masuk per kategori di tab Pemasukan.
            </p>
          )}

          <div>
            <span className="block text-sm font-medium text-[var(--text-primary)]">Ikon Kategori</span>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {CATEGORY_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setIcon(opt.key)}
                  aria-pressed={icon === opt.key}
                  className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border px-2 text-xs font-medium ${
                    icon === opt.key
                      ? "border-[var(--text-primary)] bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <CategoryGlyph icon={opt.key} className="w-5 h-5" />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[var(--text-primary)]">Warna Penanda</span>
            <div className="mt-2 flex flex-wrap gap-2.5">
              {CATEGORY_COLOR_OPTIONS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Pilih warna ${hex}`}
                  aria-pressed={color === hex}
                  className={`h-11 w-11 rounded-full border-2 transition-transform ${
                    color === hex ? "border-[var(--text-primary)] scale-105" : "border-transparent"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <label className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]">
                <span className="sr-only">Pilih warna khusus</span>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
                />
              </label>
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              Pilih salah satu warna, atau buka pemilih warna untuk nilai lain.
            </p>
          </div>

          {errorMsg ? (
            <p role="alert" className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]">
              {errorMsg}
            </p>
          ) : null}

          {editing && isDefaultCategory(editing) ? (
            <p className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
              Kategori bawaan tidak bisa dihapus. Nama, ikon, warna, dan batasnya masih bisa diubah.
            </p>
          ) : null}

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
            {editing && !isDefaultCategory(editing) ? (
              <button
                type="button"
                onClick={() => requestDelete(editing)}
                disabled={deleting || submitting}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--negative)]/40 bg-[var(--negative-bg)] px-4 text-sm font-semibold text-[var(--negative)] disabled:opacity-60"
              >
                {deleting ? "Menghapus..." : "Hapus Kategori"}
              </button>
            ) : null}
            <button
              type="submit"
              disabled={submitting || deleting}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] disabled:opacity-60"
            >
              {submitting ? "Menyimpan..." : "Simpan Kategori"}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => {
          setDeleteConfirmOpen(false);
          setDeleteTarget(null);
          setErrorMsg("");
        }}
        onConfirm={() => void handleDelete()}
        title={`Hapus Kategori: ${deleteTarget?.name ?? ""}`}
        confirmLabel="Ya, Hapus Kategori"
        pendingLabel="Menghapus..."
        pending={deleting}
        error={errorMsg}
        description={
          linkedTransactionCount > 0
            ? `${linkedTransactionCount} transaksi yang memakai kategori ini akan menjadi tanpa kategori.`
            : "Kategori ini tidak dipakai transaksi mana pun dan akan dihapus permanen."
        }
      />
    </div>
  );
}
