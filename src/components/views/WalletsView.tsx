"use client";

import React, { useState } from "react";
import { ModalDialog } from "@/components/ModalDialog";
import { PlusIcon, WalletGlyph, WalletIcon } from "@/components/Icons";
import { WalletFace } from "@/components/WalletFace";
import { formatIDR, getTodayISO, sanitizeAmountInput } from "@/lib/format";
import {
  WALLET_ICON_OPTIONS,
  WALLET_KIND_OPTIONS,
  defaultWalletIcon,
  walletBalanceMap,
} from "@/lib/wallets";
import type {
  Wallet,
  WalletBalance,
  WalletIconKey,
  WalletKind,
} from "@/types/tinkyu";

const COLOR_OPTIONS = [
  "#15803D",
  "#65A30D",
  "#0D9488",
  "#0284C7",
  "#CA8A04",
  "#DC2626",
  "#64748B",
];

function parseSignedAmount(raw: string): number {
  const negative = raw.startsWith("-");
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  const value = Number.parseInt(digits, 10);
  return negative ? -value : value;
}

function sanitizeSignedInput(raw: string): string {
  return raw.replace(/[^\d-]/g, "").replace(/(?!^)-/g, "");
}

interface WalletsViewProps {
  wallets: Wallet[];
  walletBalances: WalletBalance[];
  onRefresh: () => Promise<void>;
}

export function WalletsView({ wallets, walletBalances, onRefresh }: WalletsViewProps) {
  const balanceMap = walletBalanceMap(walletBalances);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Wallet | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<WalletKind>("cash");
  const [icon, setIcon] = useState<WalletIconKey>("cash");
  const [color, setColor] = useState("#15803D");
  const [initialRaw, setInitialRaw] = useState("");
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustWallet, setAdjustWallet] = useState<Wallet | null>(null);
  const [targetRaw, setTargetRaw] = useState("");
  const [adjustNote, setAdjustNote] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [adjustError, setAdjustError] = useState("");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteWallet, setDeleteWallet] = useState<Wallet | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [status, setStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const numericInitial = sanitizeAmountInput(initialRaw);
  const targetBalance = parseSignedAmount(targetRaw);
  const adjustCurrent = adjustWallet ? balanceMap.get(adjustWallet.id) ?? 0 : 0;
  const adjustDelta = targetBalance - adjustCurrent;

  const totalIncluded = wallets.reduce((sum, wallet) => {
    if (!wallet.include_in_total) return sum;
    return sum + (balanceMap.get(wallet.id) ?? 0);
  }, 0);
  const totalExcluded = wallets.reduce((sum, wallet) => {
    if (wallet.include_in_total) return sum;
    return sum + (balanceMap.get(wallet.id) ?? 0);
  }, 0);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setKind("cash");
    setIcon(defaultWalletIcon("cash"));
    setColor("#15803D");
    setInitialRaw("");
    setIncludeInTotal(true);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (wallet: Wallet) => {
    setEditing(wallet);
    setName(wallet.name);
    setKind(wallet.kind);
    setIcon(wallet.icon);
    setColor(wallet.color);
    setInitialRaw(wallet.initial_balance > 0 ? String(wallet.initial_balance) : "");
    setIncludeInTotal(wallet.include_in_total);
    setFormError("");
    setFormOpen(true);
  };

  const openAdjust = (wallet: Wallet) => {
    setAdjustWallet(wallet);
    setTargetRaw(String(balanceMap.get(wallet.id) ?? 0));
    setAdjustNote("");
    setAdjustError("");
    setAdjustOpen(true);
  };

  const openDelete = (wallet: Wallet) => {
    setDeleteWallet(wallet);
    setDeleteError("");
    setDeleteOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!name.trim()) {
      setFormError("Nama dompet wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editing ? `/api/wallets/${editing.id}` : "/api/wallets";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          kind,
          icon,
          color,
          initial_balance: numericInitial,
          include_in_total: includeInTotal,
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setFormError(data.message || "Gagal menyimpan dompet.");
        return;
      }
      await onRefresh();
      setFormOpen(false);
      setStatus({
        type: "ok",
        text: editing ? "Dompet berhasil diperbarui." : "Dompet baru berhasil ditambahkan.",
      });
    } catch {
      setFormError("Koneksi bermasalah saat menyimpan dompet.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustWallet) return;
    setAdjustError("");

    if (!targetRaw.trim() || Number.isNaN(targetBalance)) {
      setAdjustError("Masukkan saldo aktual dompet.");
      return;
    }
    if (adjustDelta === 0) {
      setAdjustError("Saldo dompet sudah sama dengan angka yang dimasukkan.");
      return;
    }

    setAdjusting(true);
    try {
      const res = await fetch(`/api/wallets/${adjustWallet.id}/adjustments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_balance: targetBalance,
          note: adjustNote.trim(),
          occurred_at: getTodayISO(),
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setAdjustError(data.message || "Gagal menyesuaikan saldo dompet.");
        return;
      }
      await onRefresh();
      setAdjustOpen(false);
      setStatus({
        type: "ok",
        text: `Saldo ${adjustWallet.name} disesuaikan ke ${formatIDR(targetBalance)}.`,
      });
    } catch {
      setAdjustError("Koneksi bermasalah saat menyesuaikan saldo.");
    } finally {
      setAdjusting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteWallet) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await fetch(`/api/wallets/${deleteWallet.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setDeleteError(data.message || "Gagal menghapus dompet.");
        return;
      }
      await onRefresh();
      setDeleteOpen(false);
      setStatus({ type: "ok", text: `Dompet ${deleteWallet.name} dihapus.` });
    } catch {
      setDeleteError("Koneksi bermasalah saat menghapus dompet.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Dompet Bersama
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Atur sumber dana tunai, bank, dan e-wallet. Transaksi baru bisa dicatat setelah ada dompet.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--accent-lime)] px-4 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] sm:w-auto"
        >
          <PlusIcon className="h-4 w-4" />
          <span>Tambah Dompet</span>
        </button>
      </header>

      {status ? (
        <p
          role={status.type === "err" ? "alert" : "status"}
          className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
            status.type === "err"
              ? "bg-[var(--negative-bg)] text-[var(--negative)]"
              : "bg-[var(--positive-bg)] text-[var(--positive)]"
          }`}
        >
          {status.text}
        </p>
      ) : null}

      <section aria-label="Ringkasan dompet" className="grid grid-cols-3 gap-2 @md:gap-3">
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
          <p className="flex items-start gap-1.5 text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:items-center @md:gap-2 @md:text-xs">
            <WalletIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 @md:mt-0 @md:h-4 @md:w-4" />
            Total Saldo
          </p>
          <p className="mt-1 text-[15px] font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--text-primary)] @md:mt-1.5 @md:text-xl">
            {formatIDR(totalIncluded)}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
          <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Jumlah Dompet</p>
          <p className="mt-1 text-[15px] font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--text-primary)] @md:mt-1.5 @md:text-xl">
            {wallets.length}
          </p>
        </div>
        <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 @md:p-4">
          <p className="text-[11px] font-medium leading-tight text-[var(--text-muted)] @md:text-xs">Tidak Dihitung</p>
          <p className="mt-1 text-[15px] font-bold leading-tight tabular-nums [overflow-wrap:anywhere] text-[var(--text-secondary)] @md:mt-1.5 @md:text-xl">
            {formatIDR(totalExcluded)}
          </p>
        </div>
      </section>

      {wallets.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
            <WalletIcon className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
            Belum ada dompet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            Mulai dari kosong. Buat dompet pertama untuk mencatat saldo dan transaksi bersama.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)]"
          >
            <PlusIcon className="h-4 w-4" />
            <span>Buat Dompet Pertama</span>
          </button>
        </section>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 @4xl:grid-cols-3">
          {wallets.map((wallet) => {
            const balance = balanceMap.get(wallet.id) ?? 0;
            return (
              <li key={wallet.id} className="space-y-2">
                <WalletFace wallet={wallet} balance={balance} />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openAdjust(wallet)}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Sesuaikan Saldo
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(wallet)}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => openDelete(wallet)}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg border border-[var(--negative)]/40 bg-[var(--negative-bg)] px-3 text-xs font-semibold text-[var(--negative)] hover:opacity-90"
                  >
                    Hapus
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ModalDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Ubah Dompet: ${editing.name}` : "Tambah Dompet Bersama"}
        subtitle="Tentukan nama, jenis, ikon, dan saldo awal dompet."
      >
        <form onSubmit={handleSave} className="space-y-4" noValidate>
          <div>
            <label htmlFor="wallet-name" className="block text-sm font-medium text-[var(--text-primary)]">
              Nama Dompet
            </label>
            <input
              id="wallet-name"
              type="text"
              maxLength={40}
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError("");
              }}
              placeholder="Contoh: Dompet Utama"
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
              required
            />
          </div>

          <div>
            <label htmlFor="wallet-kind" className="block text-sm font-medium text-[var(--text-primary)]">
              Jenis Dompet
            </label>
            <select
              id="wallet-kind"
              value={kind}
              onChange={(e) => {
                const nextKind = e.target.value as WalletKind;
                if (icon === defaultWalletIcon(kind)) {
                  setIcon(defaultWalletIcon(nextKind));
                }
                setKind(nextKind);
              }}
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
            >
              {WALLET_KIND_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-sm font-medium text-[var(--text-primary)]">Ikon Dompet</span>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {WALLET_ICON_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setIcon(opt.value)}
                  aria-label={opt.label}
                  aria-pressed={icon === opt.value}
                  className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[11px] font-medium ${
                    icon === opt.value
                      ? "border-[var(--accent-lime)] bg-[var(--accent-lime)]/15 text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <WalletGlyph icon={opt.value} className="h-5 w-5" />
                  <span className="text-center leading-tight">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="wallet-initial" className="block text-sm font-medium text-[var(--text-primary)]">
              Saldo Awal (IDR)
            </label>
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 focus-within:ring-2 focus-within:ring-[var(--focus-ring)]">
              <span className="text-sm font-bold text-[var(--text-secondary)]">Rp</span>
              <input
                id="wallet-initial"
                type="text"
                inputMode="numeric"
                value={numericInitial > 0 ? numericInitial.toLocaleString("id-ID") : ""}
                onChange={(e) => setInitialRaw(e.target.value)}
                placeholder="0"
                className="w-full min-h-[48px] bg-transparent tabular-nums text-[var(--text-primary)] focus:outline-none"
              />
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Mengubah saldo awal akan menggeser saldo dompet saat ini.
            </p>
          </div>

          <div>
            <span className="block text-sm font-medium text-[var(--text-primary)]">Warna Dompet</span>
            <div className="mt-2 flex flex-wrap gap-2.5">
              {COLOR_OPTIONS.map((hex) => (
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
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-3.5">
            <input
              type="checkbox"
              checked={includeInTotal}
              onChange={(e) => setIncludeInTotal(e.target.checked)}
              className="mt-0.5 h-5 w-5 rounded border-[var(--border-strong)] accent-[var(--positive)]"
            />
            <span className="text-sm">
              <span className="block font-medium text-[var(--text-primary)]">Hitung di total saldo bersama</span>
              <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
                Matikan bila dompet ini hanya untuk catatan dan tidak ingin masuk total Beranda.
              </span>
            </span>
          </label>

          {formError ? (
            <p role="alert" className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]">
              {formError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] disabled:opacity-60"
          >
            {submitting ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Tambah Dompet"}
          </button>
        </form>
      </ModalDialog>

      <ModalDialog
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title={adjustWallet ? `Sesuaikan Saldo: ${adjustWallet.name}` : "Sesuaikan Saldo"}
        subtitle="Masukkan saldo aktual dompet saat ini. Selisihnya dicatat sebagai penyesuaian."
      >
        <form onSubmit={handleAdjust} className="space-y-4" noValidate>
          <div className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-secondary)]">
            Saldo tercatat saat ini:{" "}
            <span className="font-bold tabular-nums text-[var(--text-primary)]">{formatIDR(adjustCurrent)}</span>
          </div>

          <div>
            <label htmlFor="wallet-target" className="block text-sm font-medium text-[var(--text-primary)]">
              Saldo Aktual (IDR)
            </label>
            <input
              id="wallet-target"
              type="text"
              inputMode="numeric"
              autoFocus
              value={targetRaw}
              onChange={(e) => {
                setTargetRaw(sanitizeSignedInput(e.target.value));
                if (adjustError) setAdjustError("");
              }}
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 tabular-nums text-[var(--text-primary)]"
              required
            />
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Selisih:{" "}
              <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                {adjustDelta > 0 ? "+" : ""}
                {formatIDR(adjustDelta)}
              </span>
            </p>
          </div>

          <div>
            <label htmlFor="wallet-adjust-note" className="block text-sm font-medium text-[var(--text-primary)]">
              Catatan (opsional)
            </label>
            <input
              id="wallet-adjust-note"
              type="text"
              maxLength={160}
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              placeholder="Contoh: Cocokkan dengan saldo rekening"
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
            />
          </div>

          {adjustError ? (
            <p role="alert" className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]">
              {adjustError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={adjusting}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] disabled:opacity-60"
          >
            {adjusting ? "Menyimpan..." : "Simpan Penyesuaian"}
          </button>
        </form>
      </ModalDialog>

      <ModalDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={deleteWallet ? `Hapus Dompet: ${deleteWallet.name}` : "Hapus Dompet"}
        subtitle="Tindakan ini tidak bisa dibatalkan."
      >
        <div className="space-y-4">
          <p className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-3 text-sm text-[var(--negative)]">
            Semua transaksi dan penyesuaian saldo yang terkait dompet ini akan ikut terhapus.
            Kamu bisa membuat dompet baru kapan saja.
          </p>

          {deleteError ? (
            <p role="alert" className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]">
              {deleteError}
            </p>
          ) : null}

          <div className="flex gap-2.5 justify-end">
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--negative)] px-4 text-sm font-semibold text-[var(--negative-ink)] disabled:opacity-60"
            >
              {deleting ? "Menghapus..." : "Ya, Hapus Dompet"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
