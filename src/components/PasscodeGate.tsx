"use client";

import React, { useState } from "react";
import { EyeIcon, LockIcon, TinkyuMark } from "@/components/Icons";
import { QuickThemeButton } from "@/components/ThemeToggle";
import { isValidPasscode, sanitizePasscodeInput } from "@/lib/passcode";

export interface AuthStatusPayload {
  configured: boolean;
  missing?: string[];
  schemaReady?: boolean;
  initialized: boolean;
  authenticated: boolean;
  workspaceName?: string;
  setupProtected?: boolean;
  code?: string;
  message?: string;
}

interface PasscodeGateProps {
  status: AuthStatusPayload;
  onSuccess: () => void;
  onRetryStatus: () => void;
}

export function PasscodeGate({ status, onSuccess, onRetryStatus }: PasscodeGateProps) {
  const [workspaceName, setWorkspaceName] = useState("Ruang Tinkyu");
  const [setupToken, setSetupToken] = useState("");
  const [passcode, setPasscode] = useState("");
  const [confirmPasscode, setConfirmPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!status.configured || status.code === "SUPABASE_NOT_CONFIGURED") {
    const missingKeys = status.missing?.length
      ? status.missing
      : ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];

    return (
      <main id="main-content" className="min-h-dvh flex items-center justify-center px-4 py-10">
        <section className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <TinkyuMark />
              <span className="text-xl font-bold tracking-tight">Tinkyu</span>
            </div>
            <QuickThemeButton />
          </div>

          <h1 className="mt-6 text-2xl font-bold tracking-tight">Konfigurasi Supabase Diperlukan</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            Tinkyu menyimpan seluruh data ruang bersama di database Supabase Anda. Sebelum mulai digunakan, lengkapi konfigurasi berikut terlebih dahulu.
          </p>

          <ol className="mt-5 space-y-3 text-sm text-[var(--text-primary)] list-decimal list-inside">
            <li>
              Salin file <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5">.env.example</code> menjadi{" "}
              <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5">.env.local</code>, lalu isi variabel:{" "}
              <span className="font-semibold">{missingKeys.join(", ")}</span>.
            </li>
            <li>
              Jalankan skrip <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5">supabase/schema.sql</code> di SQL Editor pada dashboard Supabase Anda.
            </li>
            <li>Muat ulang server aplikasi dan tekan tombol periksa ulang di bawah.</li>
          </ol>

          <button
            type="button"
            onClick={onRetryStatus}
            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)]"
          >
            Periksa Koneksi Supabase
          </button>
        </section>
      </main>
    );
  }

  if (status.schemaReady === false || status.code === "SCHEMA_NOT_READY") {
    return (
      <main id="main-content" className="min-h-dvh flex items-center justify-center px-4 py-10">
        <section className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <TinkyuMark />
              <span className="text-xl font-bold tracking-tight">Tinkyu</span>
            </div>
            <QuickThemeButton />
          </div>

          <h1 className="mt-6 text-2xl font-bold tracking-tight">Tabel Database Belum Siap</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {status.message ||
              "Koneksi ke Supabase berhasil, tetapi tabel Tinkyu belum ditemukan. Jalankan isi file supabase/schema.sql di SQL Editor Supabase terlebih dahulu."}
          </p>

          <button
            type="button"
            onClick={onRetryStatus}
            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)]"
          >
            Periksa Ulang Tabel Database
          </button>
        </section>
      </main>
    );
  }

  const isSetup = !status.initialized;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const trimmed = passcode.trim();
    if (isSetup) {
      if (!isValidPasscode(trimmed)) {
        setErrorMsg("Passcode harus terdiri dari 4 sampai 20 angka.");
        return;
      }
      if (trimmed !== confirmPasscode.trim()) {
        setErrorMsg("Konfirmasi passcode tidak sama.");
        return;
      }
      if (status.setupProtected && !setupToken.trim()) {
        setErrorMsg("Token setup wajib diisi.");
        return;
      }
    } else if (!trimmed) {
      setErrorMsg("Masukkan passcode ruang bersama.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isSetup ? "/api/auth/setup" : "/api/auth/login";
      const payload = isSetup
        ? {
            passcode: trimmed,
            workspaceName: workspaceName.trim() || "Ruang Tinkyu",
            setupToken: setupToken.trim(),
          }
        : { passcode: trimmed };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setErrorMsg(data.message || "Gagal memverifikasi passcode.");
        return;
      }

      onSuccess();
    } catch {
      setErrorMsg("Tidak dapat menghubungi server. Periksa koneksi Anda lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main id="main-content" className="min-h-dvh flex items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <TinkyuMark />
            <span className="text-xl font-bold tracking-tight">Tinkyu</span>
          </div>
          <QuickThemeButton />
        </div>

        <div className="mt-6 flex items-center gap-2.5 text-sm font-medium text-[var(--positive)]">
          <LockIcon className="w-4 h-4" />
          <span>{isSetup ? "Pengaturan Awal Ruang Bersama" : status.workspaceName || "Ruang Tinkyu"}</span>
        </div>

        <h1 className="mt-2 text-2xl font-bold tracking-tight">
          {isSetup ? "Buat Passcode Bersama" : "Masuk ke Ruang Bersama"}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          {isSetup
            ? "Cukup satu orang yang membuat passcode awal. Setelah itu, Anda berdua memakai passcode yang sama untuk mengelola anggaran bersama."
            : "Masukkan passcode yang sudah dibuat untuk melihat dan mengelola anggaran bersama."}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {isSetup ? (
            <div>
              <label htmlFor="workspace-name" className="block text-sm font-medium text-[var(--text-primary)]">
                Nama Ruang Bersama
              </label>
              <input
                id="workspace-name"
                name="workspaceName"
                type="text"
                maxLength={60}
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="Contoh: Rumah Kita"
                className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
              />
            </div>
          ) : null}

          {isSetup && status.setupProtected ? (
            <div>
              <label htmlFor="setup-token" className="block text-sm font-medium text-[var(--text-primary)]">
                Token Setup
              </label>
              <input
                id="setup-token"
                name="setupToken"
                type="password"
                autoComplete="off"
                value={setupToken}
                onChange={(e) => {
                  setSetupToken(e.target.value);
                  if (errorMsg) setErrorMsg("");
                }}
                placeholder="Masukkan token setup server"
                className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
                required
              />
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Token ini berasal dari variabel TINKYU_SETUP_TOKEN di server.
              </p>
            </div>
          ) : null}

          <div>
            <label htmlFor="passcode-input" className="block text-sm font-medium text-[var(--text-primary)]">
              Passcode Bersama
            </label>
            <div className="relative mt-1.5">
              <input
                id="passcode-input"
                name="passcode"
                type={showPasscode ? "text" : "password"}
                inputMode={isSetup ? "numeric" : "text"}
                pattern={isSetup ? "[0-9]{4,20}" : undefined}
                maxLength={20}
                autoComplete={isSetup ? "new-password" : "current-password"}
                value={passcode}
                onChange={(e) => {
                  setPasscode(isSetup ? sanitizePasscodeInput(e.target.value) : e.target.value);
                  if (errorMsg) setErrorMsg("");
                }}
                aria-invalid={Boolean(errorMsg)}
                aria-describedby="passcode-help"
                placeholder={isSetup ? "4-20 angka" : "Masukkan passcode"}
                className="w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] pl-3.5 pr-12 text-[var(--text-primary)]"
                required
              />
              <button
                type="button"
                onClick={() => setShowPasscode((prev) => !prev)}
                aria-pressed={showPasscode}
                aria-label={showPasscode ? "Sembunyikan passcode" : "Tampilkan passcode"}
                className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                <EyeIcon off={showPasscode} className="w-5 h-5" />
              </button>
            </div>
            <p id="passcode-help" className="mt-1 text-xs text-[var(--text-muted)]">
              {isSetup
                ? "Minimal 4 angka. Pakai lebih panjang agar lebih sulit ditebak."
                : "Masukkan passcode ruang Tinkyu Anda."}
            </p>
          </div>

          {isSetup ? (
            <div>
              <label htmlFor="passcode-confirm" className="block text-sm font-medium text-[var(--text-primary)]">
                Ulangi Passcode
              </label>
              <input
                id="passcode-confirm"
                name="confirmPasscode"
                type={showPasscode ? "text" : "password"}
                inputMode="numeric"
                pattern="[0-9]{4,20}"
                maxLength={20}
                autoComplete="new-password"
                value={confirmPasscode}
                onChange={(e) => {
                  setConfirmPasscode(sanitizePasscodeInput(e.target.value));
                  if (errorMsg) setErrorMsg("");
                }}
                placeholder="Ketik ulang passcode"
                className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
                required
              />
            </div>
          ) : null}

          {errorMsg ? (
            <p role="alert" className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]">
              {errorMsg}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] disabled:opacity-60"
          >
            {submitting
              ? "Memproses..."
              : isSetup
                ? "Simpan Passcode & Mulai"
                : "Buka Ruang Bersama"}
          </button>
        </form>
      </section>
    </main>
  );
}
