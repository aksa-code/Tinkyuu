"use client";

import Image from "next/image";
import React, { useState } from "react";
import { ModalDialog } from "@/components/ModalDialog";
import {
  applyColorScheme,
  useColorSchemePreference,
  type ColorSchemePreference,
} from "@/components/ThemeToggle";
import { isValidPasscode, sanitizePasscodeInput } from "@/lib/passcode";
import type { Workspace, WorkspaceBundle } from "@/types/tinkyu";

interface SettingsViewProps {
  bundle: WorkspaceBundle;
  onRefresh: () => Promise<void>;
  onLockWorkspace: () => Promise<void>;
}

async function compressImageFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = document.createElement("img");
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Gagal membaca berkas gambar."));
      image.src = objectUrl;
    });

    const maxSide = 256;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Browser tidak mendukung pemrosesan gambar.");
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function SettingsView({ bundle, onRefresh, onLockWorkspace }: SettingsViewProps) {
  const { workspace } = bundle;
  const [name, setName] = useState(workspace.name);
  const [cycleDay, setCycleDay] = useState(String(workspace.cycle_start_day));
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [generalStatus, setGeneralStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [avatarBusy, setAvatarBusy] = useState<"a" | "b" | null>(null);
  const [avatarStatus, setAvatarStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const themePref = useColorSchemePreference();

  const [currentPasscode, setCurrentPasscode] = useState("");
  const [newPasscode, setNewPasscode] = useState("");
  const [confirmNewPasscode, setConfirmNewPasscode] = useState("");
  const [savingPasscode, setSavingPasscode] = useState(false);
  const [passcodeStatus, setPasscodeStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetPasscode, setResetPasscode] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState("");

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralStatus(null);

    if (!name.trim()) {
      setGeneralStatus({ type: "err", text: "Nama ruang bersama tidak boleh kosong." });
      return;
    }

    setSavingGeneral(true);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          cycle_start_day: Number(cycleDay),
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setGeneralStatus({ type: "err", text: data.message || "Gagal menyimpan pengaturan." });
        return;
      }
      await onRefresh();
      setGeneralStatus({ type: "ok", text: "Pengaturan ruang bersama berhasil diperbarui." });
    } catch {
      setGeneralStatus({ type: "err", text: "Koneksi bermasalah saat menyimpan." });
    } finally {
      setSavingGeneral(false);
    }
  };

  const handleAvatarChange = async (slot: "a" | "b", file: File | null) => {
    setAvatarStatus(null);
    setAvatarBusy(slot);
    try {
      const dataUrl = file ? await compressImageFile(file) : null;
      const payload: Partial<Workspace> =
        slot === "a" ? { partner_a_avatar: dataUrl } : { partner_b_avatar: dataUrl };

      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setAvatarStatus({ type: "err", text: data.message || "Gagal memperbarui foto profil." });
        return;
      }
      await onRefresh();
      setAvatarStatus({
        type: "ok",
        text: file ? "Foto profil berhasil diperbarui." : "Foto profil dikembalikan ke ikon standar.",
      });
    } catch (err) {
      setAvatarStatus({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal memproses foto profil.",
      });
    } finally {
      setAvatarBusy(null);
    }
  };

  const handleThemeSelect = (pref: ColorSchemePreference) => {
    applyColorScheme(pref);
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeStatus(null);

    if (!currentPasscode.trim()) {
      setPasscodeStatus({ type: "err", text: "Masukkan passcode saat ini." });
      return;
    }
    if (!isValidPasscode(newPasscode.trim())) {
      setPasscodeStatus({ type: "err", text: "Passcode baru harus terdiri dari 4 sampai 20 angka." });
      return;
    }
    if (newPasscode.trim() !== confirmNewPasscode.trim()) {
      setPasscodeStatus({ type: "err", text: "Konfirmasi passcode baru tidak cocok." });
      return;
    }

    setSavingPasscode(true);
    try {
      const res = await fetch("/api/auth/passcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPasscode: currentPasscode.trim(),
          newPasscode: newPasscode.trim(),
        }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setPasscodeStatus({ type: "err", text: data.message || "Gagal mengubah passcode." });
        return;
      }
      setCurrentPasscode("");
      setNewPasscode("");
      setConfirmNewPasscode("");
      setPasscodeStatus({ type: "ok", text: "Passcode bersama berhasil diperbarui." });
    } catch {
      setPasscodeStatus({ type: "err", text: "Koneksi bermasalah saat mengubah passcode." });
    } finally {
      setSavingPasscode(false);
    }
  };

  const handleExportJson = () => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      workspace: {
        name: bundle.workspace.name,
        cycle_start_day: bundle.workspace.cycle_start_day,
      },
      categories: bundle.categories,
      wallets: bundle.wallets,
      walletAdjustments: bundle.walletAdjustments,
      walletBalances: bundle.walletBalances,
      transactions: bundle.transactions,
      goals: bundle.goals,
      goalEntries: bundle.goalEntries,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tinkyu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetData = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    if (!resetPasscode.trim()) {
      setResetError("Masukkan passcode untuk mengonfirmasi reset data.");
      return;
    }

    setResetting(true);
    try {
      const res = await fetch("/api/workspace/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: resetPasscode.trim() }),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setResetError(data.message || "Gagal mereset data.");
        return;
      }
      await onRefresh();
      setResetPasscode("");
      setResetOpen(false);
    } catch {
      setResetError("Koneksi bermasalah saat mereset data.");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          Pengaturan Bersama
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Kelola identitas ruang bersama, foto profil berdua, tema, passcode, dan cadangan data.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section
          aria-labelledby="settings-general-heading"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <h2 id="settings-general-heading" className="text-base font-semibold text-[var(--text-primary)]">
            Ruang & Siklus Anggaran
          </h2>
          <form onSubmit={handleSaveGeneral} className="mt-4 space-y-4" noValidate>
            <div>
              <label htmlFor="set-ws-name" className="block text-sm font-medium text-[var(--text-primary)]">
                Nama Ruang Bersama
              </label>
              <input
                id="set-ws-name"
                type="text"
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
                required
              />
            </div>

            <div>
              <label htmlFor="set-cycle-day" className="block text-sm font-medium text-[var(--text-primary)]">
                Tanggal Mulai Siklus Bulanan
              </label>
              <select
                id="set-cycle-day"
                value={cycleDay}
                onChange={(e) => setCycleDay(e.target.value)}
                className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day}>
                    Setiap tanggal {day}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Mata uang tetap menggunakan Rupiah (IDR).
              </p>
            </div>

            {generalStatus ? (
              <p
                role={generalStatus.type === "err" ? "alert" : "status"}
                className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                  generalStatus.type === "err"
                    ? "bg-[var(--negative-bg)] text-[var(--negative)]"
                    : "bg-[var(--positive-bg)] text-[var(--positive)]"
                }`}
              >
                {generalStatus.text}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={savingGeneral}
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] disabled:opacity-60"
            >
              {savingGeneral ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>
          </form>
        </section>

        <section
          aria-labelledby="settings-avatars-heading"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <h2 id="settings-avatars-heading" className="text-base font-semibold text-[var(--text-primary)]">
            Foto Profil Berdua
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Foto ini tampil di pojok kanan atas sebagai penanda ruang bersama. Anda bebas mengganti atau mengosongkannya kapan saja.
          </p>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                { slot: "a" as const, title: "Foto Profil 1", src: workspace.partner_a_avatar },
                { slot: "b" as const, title: "Foto Profil 2", src: workspace.partner_b_avatar },
              ]
            ).map((item) => (
              <div
                key={item.slot}
                className="flex flex-col items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4 text-center"
              >
                {item.src ? (
                  <Image
                    src={item.src}
                    alt={item.title}
                    width={72}
                    height={72}
                    unoptimized
                    className="h-18 w-18 rounded-full object-cover border border-[var(--border-strong)]"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="inline-flex h-18 w-18 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                  >
                    <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.7">
                      <circle cx="12" cy="8.5" r="3.5" />
                      <path d="M5 19.5c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" strokeLinecap="round" />
                    </svg>
                  </span>
                )}
                <p className="mt-2.5 text-sm font-semibold text-[var(--text-primary)]">{item.title}</p>

                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <label className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]">
                    <span>{avatarBusy === item.slot ? "Mengunggah..." : "Pilih Foto"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={avatarBusy !== null}
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        if (file) void handleAvatarChange(item.slot, file);
                        e.target.value = "";
                      }}
                      className="sr-only"
                    />
                  </label>

                  {item.src ? (
                    <button
                      type="button"
                      disabled={avatarBusy !== null}
                      onClick={() => void handleAvatarChange(item.slot, null)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    >
                      Hapus
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {avatarStatus ? (
            <p
              role={avatarStatus.type === "err" ? "alert" : "status"}
              className={`mt-4 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                avatarStatus.type === "err"
                  ? "bg-[var(--negative-bg)] text-[var(--negative)]"
                  : "bg-[var(--positive-bg)] text-[var(--positive)]"
              }`}
            >
              {avatarStatus.text}
            </p>
          ) : null}
        </section>

        <section
          aria-labelledby="settings-theme-heading"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <h2 id="settings-theme-heading" className="text-base font-semibold text-[var(--text-primary)]">
            Tampilan Aplikasi
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Pilih mode terang, mode gelap, atau ikuti pengaturan sistem perangkat Anda.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-[var(--bg-subtle)] p-1.5">
            {(
              [
                { value: "system", label: "Sistem" },
                { value: "light", label: "Terang" },
                { value: "dark", label: "Gelap" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleThemeSelect(opt.value)}
                aria-pressed={themePref === opt.value}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                  themePref === opt.value
                    ? "bg-[var(--accent-lime)] text-[var(--accent-lime-ink)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="settings-passcode-heading"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <h2 id="settings-passcode-heading" className="text-base font-semibold text-[var(--text-primary)]">
            Keamanan Passcode Bersama
          </h2>
          <form onSubmit={handleChangePasscode} className="mt-4 space-y-3" noValidate>
            <div>
              <label htmlFor="pass-current" className="block text-sm font-medium text-[var(--text-primary)]">
                Passcode Saat Ini
              </label>
              <input
                id="pass-current"
                type="password"
                autoComplete="current-password"
                value={currentPasscode}
                onChange={(e) => setCurrentPasscode(e.target.value)}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="pass-new" className="block text-sm font-medium text-[var(--text-primary)]">
                  Passcode Baru
                </label>
                <input
                  id="pass-new"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4,20}"
                  maxLength={20}
                  autoComplete="new-password"
                  value={newPasscode}
                  onChange={(e) => setNewPasscode(sanitizePasscodeInput(e.target.value))}
                  className="mt-1 w-full min-h-[46px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
                  required
                />
              </div>
              <div>
                <label htmlFor="pass-confirm" className="block text-sm font-medium text-[var(--text-primary)]">
                  Ulangi Passcode Baru
                </label>
                <input
                  id="pass-confirm"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4,20}"
                  maxLength={20}
                  autoComplete="new-password"
                  value={confirmNewPasscode}
                  onChange={(e) => setConfirmNewPasscode(sanitizePasscodeInput(e.target.value))}
                  className="mt-1 w-full min-h-[46px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
                  required
                />
              </div>
            </div>

            <p className="text-xs text-[var(--text-muted)]">
              Passcode baru terdiri dari 4 sampai 20 angka.
            </p>

            {passcodeStatus ? (
              <p
                role={passcodeStatus.type === "err" ? "alert" : "status"}
                className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                  passcodeStatus.type === "err"
                    ? "bg-[var(--negative-bg)] text-[var(--negative)]"
                    : "bg-[var(--positive-bg)] text-[var(--positive)]"
                }`}
              >
                {passcodeStatus.text}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="submit"
                disabled={savingPasscode}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--accent-lime)] px-4 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] disabled:opacity-60"
              >
                {savingPasscode ? "Menyimpan..." : "Perbarui Passcode"}
              </button>
              <button
                type="button"
                onClick={() => void onLockWorkspace()}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                Kunci Ruang Sekarang
              </button>
            </div>
          </form>
        </section>
      </div>

      <section
        aria-labelledby="settings-data-heading"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <h2 id="settings-data-heading" className="text-base font-semibold text-[var(--text-primary)]">
          Cadangan & Reset Data
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Unduh salinan data dompet, transaksi, kategori, dan goals bersama dalam format JSON, atau bersihkan seluruh data transaksi, goals, dan penyesuaian saldo.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            Ekspor Data (JSON)
          </button>
          <button
            type="button"
            onClick={() => {
              setResetPasscode("");
              setResetError("");
              setResetOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--negative)]/40 bg-[var(--negative-bg)] px-4 text-sm font-semibold text-[var(--negative)] hover:opacity-90"
          >
            Reset Semua Data Keuangan
          </button>
        </div>
      </section>

      <ModalDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Konfirmasi Reset Data"
        subtitle="Tindakan ini menghapus seluruh transaksi, goals, penyesuaian saldo dompet, dan batas anggaran kategori secara permanen."
      >
        <form onSubmit={handleResetData} className="space-y-4" noValidate>
          <div>
            <label htmlFor="reset-passcode" className="block text-sm font-medium text-[var(--text-primary)]">
              Masukkan Passcode Bersama untuk Konfirmasi
            </label>
            <input
              id="reset-passcode"
              type="password"
              autoFocus
              value={resetPasscode}
              onChange={(e) => setResetPasscode(e.target.value)}
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
              required
            />
          </div>

          {resetError ? (
            <p role="alert" className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]">
              {resetError}
            </p>
          ) : null}

          <div className="flex gap-2.5 justify-end">
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={resetting}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--negative)] px-4 text-sm font-semibold text-[var(--negative-ink)] disabled:opacity-60"
            >
              {resetting ? "Mereset..." : "Ya, Hapus Data"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
