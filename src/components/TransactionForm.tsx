"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CategoryPresetChips } from "@/components/CategoryPresetChips";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CategoryGlyph, MicIcon, PlusIcon, ReceiptIcon } from "@/components/Icons";
import { CATEGORY_COLOR_OPTIONS, CATEGORY_ICON_OPTIONS } from "@/lib/categories";
import { formatIDR, getTodayISO, sanitizeAmountInput } from "@/lib/format";
import { walletBalanceMap } from "@/lib/wallets";
import type { ReceiptScanResult } from "@/lib/receipt";
import {
  getSpeechRecognition,
  parseSpokenTransaction,
  speechErrorMessage,
  type SpeechRecognitionLike,
} from "@/lib/speech";
import type {
  Category,
  CategoryIconKey,
  SharedTransaction,
  TransactionType,
  Wallet,
  WalletBalance,
} from "@/types/tinkyu";

const ReceiptScannerDialog = dynamic(
  () => import("@/components/ReceiptScannerDialog").then((mod) => mod.ReceiptScannerDialog),
  { ssr: false }
);

interface TransactionFormProps {
  categories: Category[];
  wallets: Wallet[];
  walletBalances: WalletBalance[];
  editingTransaction?: SharedTransaction | null;
  onSaved: (transaction?: SharedTransaction, deletedId?: string) => Promise<void> | void;
  onCategoryCreated?: (category: Category) => void;
  onDone?: () => void;
  onCreateWallet?: () => void;
  onOpenFull?: () => void;
  variant?: "modal" | "panel" | "quick";
}

export function TransactionForm({
  categories,
  wallets,
  walletBalances,
  editingTransaction,
  onSaved,
  onCategoryCreated,
  onDone,
  onCreateWallet,
  onOpenFull,
  variant = "modal",
}: TransactionFormProps) {
  const isQuick = variant === "quick";
  const fieldId = useId();
  const amountId = `${fieldId}-amount`;
  const dateId = `${fieldId}-date`;
  const noteId = `${fieldId}-note`;
  const walletIdField = `${fieldId}-wallet`;
  const toWalletIdField = `${fieldId}-to-wallet`;
  const categoryCreatorId = `${fieldId}-category-creator`;
  const newCategoryNameId = `${fieldId}-category-name`;

  const initialType: TransactionType = isQuick
    ? "expense"
    : editingTransaction?.type ?? "expense";
  const initialCategories = categories.filter((cat) => cat.kind === initialType);

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountRaw, setAmountRaw] = useState(() =>
    editingTransaction ? String(editingTransaction.amount) : ""
  );
  const [categoryId, setCategoryId] = useState<string>(() => {
    if (editingTransaction?.category_id) return editingTransaction.category_id;
    return initialType === "income" ? "" : initialCategories[0]?.id ?? "";
  });
  const [walletId, setWalletId] = useState<string>(
    () => editingTransaction?.wallet_id ?? wallets[0]?.id ?? ""
  );
  const [toWalletId, setToWalletId] = useState<string>(() => {
    const preferred = editingTransaction?.to_wallet_id;
    if (preferred) return preferred;
    const sourceId = editingTransaction?.wallet_id ?? wallets[0]?.id ?? "";
    return wallets.find((wallet) => wallet.id !== sourceId)?.id ?? "";
  });
  const [occurredAt, setOccurredAt] = useState(
    () => editingTransaction?.occurred_at ?? getTodayISO()
  );
  const [note, setNote] = useState(() => editingTransaction?.note ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [categoryCreatorOpen, setCategoryCreatorOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryIcon, setNewCategoryIcon] = useState<CategoryIconKey>("food");
  const [newCategoryColor, setNewCategoryColor] = useState(CATEGORY_COLOR_OPTIONS[0]);
  const [categorySaving, setCategorySaving] = useState(false);
  const [categoryError, setCategoryError] = useState("");
  const [categoryNotice, setCategoryNotice] = useState("");
  const [inputNotice, setInputNotice] = useState("");
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceInterim, setVoiceInterim] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const numericAmount = sanitizeAmountInput(amountRaw);
  const formattedPreview = numericAmount > 0 ? formatIDR(numericAmount) : "Rp 0";
  const isTransfer = type === "transfer";
  const showNote = !isQuick || quickNoteOpen || note.length > 0;
  const visibleCategories = categories.filter((cat) => cat.kind === type);
  const selectedCategoryId = visibleCategories.some((cat) => cat.id === categoryId)
    ? categoryId
    : "";
  const categoryKind = type === "income" ? "income" : "expense";
  const balanceMap = walletBalanceMap(walletBalances);
  const hasWallets = wallets.length > 0;
  const canTransfer = wallets.length >= 2;
  const effectiveWalletId = wallets.some((wallet) => wallet.id === walletId)
    ? walletId
    : wallets[0]?.id ?? "";
  const destinationWalletId = wallets.some(
    (wallet) => wallet.id === toWalletId && wallet.id !== effectiveWalletId
  )
    ? toWalletId
    : wallets.find((wallet) => wallet.id !== effectiveWalletId)?.id ?? "";

  const walletOptionLabel = (wallet: Wallet) =>
    `${wallet.name} · ${formatIDR(balanceMap.get(wallet.id) ?? 0)}`;

  const resetForm = () => {
    setType("expense");
    setAmountRaw("");
    setCategoryId(categories.find((cat) => cat.kind === "expense")?.id ?? "");
    setWalletId(wallets[0]?.id ?? "");
    setToWalletId(wallets.find((wallet) => wallet.id !== wallets[0]?.id)?.id ?? "");
    setOccurredAt(getTodayISO());
    setNote("");
    setErrorMsg("");
    setInputNotice("");
    setQuickNoteOpen(false);
    setCategoryCreatorOpen(false);
    setNewCategoryName("");
    setCategoryError("");
    setCategoryNotice("");
  };

  const handleReceiptResult = (result: ReceiptScanResult) => {
    setErrorMsg("");
    setType("expense");
    setCategoryId(categories.find((cat) => cat.kind === "expense")?.id ?? "");

    if (result.amount !== undefined) {
      setAmountRaw(String(result.amount));
      setInputNotice(
        "Struk terbaca. Periksa nominal, tanggal, kategori, dan dompet sebelum menyimpan."
      );
    } else {
      setInputNotice(
        "Teks struk terbaca, tetapi nominal belum ditemukan. Isi nominal manual sebelum menyimpan."
      );
    }

    if (result.note) {
      setNote(result.note);
      setQuickNoteOpen(true);
    }
    if (result.date) setOccurredAt(result.date);
  };

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  const applyVoiceTranscript = (transcript: string) => {
    const parsed = parseSpokenTransaction(transcript, categories, type);

    if (isQuick && parsed.type && parsed.type !== "expense") {
      setVoiceError("Pemasukan dan transfer dicatat lewat Opsi lengkap.");
      setInputNotice("");
      return;
    }

    if (parsed.type && parsed.type !== "transfer" && parsed.type !== type) {
      setType(parsed.type);
      setCategoryId(parsed.categoryId ?? "");
    } else if (parsed.categoryId) {
      setCategoryId(parsed.categoryId);
    }

    if (parsed.amount !== undefined) {
      setAmountRaw(String(parsed.amount));
    }
    if (parsed.note) {
      setNote(parsed.note);
      setQuickNoteOpen(true);
    }

    if (parsed.amount !== undefined) {
      setErrorMsg("");
      setVoiceError("");
      setInputNotice(
        `Terdengar "${transcript}". Periksa nominal, kategori, dan dompet sebelum menyimpan.`
      );
    } else {
      setInputNotice("");
      setVoiceError(
        'Nominal belum terbaca. Coba sebut angkanya, misal "makan siang lima puluh ribu".'
      );
    }
  };

  const stopVoice = () => {
    recognitionRef.current?.stop();
  };

  const startVoice = () => {
    if (voiceListening) {
      stopVoice();
      return;
    }

    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      setVoiceError(
        "Input suara belum didukung di browser ini. Coba Chrome atau Edge, atau isi manual."
      );
      return;
    }

    setVoiceError("");
    setVoiceInterim("");
    setInputNotice("");

    const recognition = new Recognition();
    recognition.lang = "id-ID";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setVoiceListening(true);
      setVoiceError("");
    };

    recognition.onresult = (event) => {
      let interim = "";
      let finalText = "";

      for (let resultIndex = event.resultIndex; resultIndex < event.results.length; resultIndex += 1) {
        const result = event.results[resultIndex];
        const transcript = result[0]?.transcript ?? "";
        if (result.isFinal) finalText += transcript;
        else interim += transcript;
      }

      if (interim) setVoiceInterim(interim.trim());
      if (finalText) {
        setVoiceInterim("");
        applyVoiceTranscript(finalText.trim());
      }
    };

    recognition.onerror = (event) => {
      const message = speechErrorMessage(event.error);
      if (message) setVoiceError(message);
      setVoiceListening(false);
      setVoiceInterim("");
    };

    recognition.onend = () => {
      setVoiceListening(false);
      setVoiceInterim("");
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setVoiceError("Tidak bisa memulai mikrofon. Coba lagi atau isi manual.");
    }
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setErrorMsg("");
    setCategoryCreatorOpen(false);
    setCategoryError("");
    if (voiceError) setVoiceError("");

    if (nextType === "transfer") {
      setCategoryId("");
      if (!destinationWalletId || destinationWalletId === effectiveWalletId) {
        setToWalletId(wallets.find((wallet) => wallet.id !== effectiveWalletId)?.id ?? "");
      }
      return;
    }

    const nextCategory = categories.find((cat) => cat.kind === nextType)?.id ?? "";
    setCategoryId(nextType === "income" ? "" : nextCategory);
  };

  const openCategoryCreator = () => {
    setCategoryCreatorOpen(true);
    setNewCategoryName("");
    setNewCategoryIcon(type === "income" ? "work" : "food");
    setNewCategoryColor(CATEGORY_COLOR_OPTIONS[0]);
    setCategoryError("");
    setCategoryNotice("");
  };

  const closeCategoryCreator = () => {
    setCategoryCreatorOpen(false);
    setCategoryError("");
  };

  const handleCreateCategory = async () => {
    const kind = type === "income" ? "income" : "expense";
    const name = newCategoryName.trim();
    setCategoryError("");

    if (!name) {
      setCategoryError("Nama kategori belum diisi.");
      return;
    }
    if (name.length > 40) {
      setCategoryError("Nama kategori maksimal 40 karakter.");
      return;
    }
    if (
      categories.some(
        (category) =>
          category.kind === kind && category.name.trim().toLowerCase() === name.toLowerCase()
      )
    ) {
      setCategoryError("Kategori dengan nama itu sudah ada.");
      return;
    }

    setCategorySaving(true);
    try {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          kind,
          icon: newCategoryIcon,
          color: newCategoryColor,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setCategoryError(data?.message ?? "Kategori belum bisa disimpan. Coba lagi.");
        return;
      }

      const category = data?.category as Category;
      if (!category?.id) {
        setCategoryError("Kategori tersimpan, tetapi data belum lengkap. Muat ulang halaman.");
        return;
      }
      onCategoryCreated?.(category);
      setCategoryId(category.id);
      setCategoryNotice(`Kategori "${category.name}" ditambahkan dan langsung dipilih.`);
      setCategoryCreatorOpen(false);
      setNewCategoryName("");
    } catch {
      setCategoryError("Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.");
    } finally {
      setCategorySaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!hasWallets) {
      setErrorMsg("Belum ada dompet. Buat dompet dulu di halaman Dompet.");
      return;
    }
    if (numericAmount <= 0) {
      setErrorMsg("Nominal transaksi harus lebih dari Rp 0.");
      return;
    }
    if (!effectiveWalletId) {
      setErrorMsg("Pilih dompet untuk transaksi ini.");
      return;
    }
    if (isTransfer) {
      if (!canTransfer) {
        setErrorMsg("Transfer membutuhkan minimal dua dompet.");
        return;
      }
      if (!destinationWalletId) {
        setErrorMsg("Pilih dompet tujuan transfer.");
        return;
      }
      if (destinationWalletId === effectiveWalletId) {
        setErrorMsg("Dompet asal dan dompet tujuan harus berbeda.");
        return;
      }
    }
    if (!occurredAt) {
      setErrorMsg("Tanggal transaksi wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const url = editingTransaction
        ? `/api/transactions/${editingTransaction.id}`
        : "/api/transactions";
      const method = editingTransaction ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          amount: numericAmount,
          category_id: isTransfer ? null : selectedCategoryId || null,
          wallet_id: effectiveWalletId,
          to_wallet_id: isTransfer ? destinationWalletId : null,
          occurred_at: occurredAt,
          note: note.trim(),
        }),
      });

      const data = (await res.json()) as { message?: string; transaction?: SharedTransaction };
      if (!res.ok) {
        setErrorMsg(data.message || "Gagal menyimpan transaksi.");
        return;
      }

      await onSaved(data.transaction);
      if (editingTransaction) {
        onDone?.();
      } else if (variant === "modal") {
        onDone?.();
      } else if (isQuick) {
        resetForm();
        setInputNotice("Transaksi tersimpan. Bisa langsung catat yang berikutnya.");
      } else {
        resetForm();
      }
    } catch {
      setErrorMsg("Koneksi bermasalah saat menyimpan transaksi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingTransaction) return;
    setDeleting(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/transactions/${editingTransaction.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { message?: string };
        setErrorMsg(data.message || "Gagal menghapus transaksi.");
        return;
      }
      await onSaved(undefined, editingTransaction.id);
      setDeleteConfirmOpen(false);
      onDone?.();
    } catch {
      setErrorMsg("Koneksi bermasalah saat menghapus transaksi.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className={isQuick ? "space-y-3" : "space-y-5"} noValidate>
      {!isQuick ? (
      <fieldset>
        <legend className="sr-only">Jenis transaksi</legend>
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--bg-subtle)] p-1.5">
          <button
            type="button"
            onClick={() => handleTypeChange("expense")}
            aria-pressed={type === "expense"}
            className={`min-h-[44px] rounded-xl px-1 text-xs font-semibold transition-colors sm:text-sm ${
              type === "expense"
                ? "bg-[var(--accent-lime)] text-[var(--accent-lime-ink)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            - Keluar
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange("income")}
            aria-pressed={type === "income"}
            className={`min-h-[44px] rounded-xl px-1 text-xs font-semibold transition-colors sm:text-sm ${
              type === "income"
                ? "bg-[var(--accent-lime)] text-[var(--accent-lime-ink)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            + Masuk
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange("transfer")}
            aria-pressed={type === "transfer"}
            className={`min-h-[44px] rounded-xl px-1 text-xs font-semibold transition-colors sm:text-sm ${
              type === "transfer"
                ? "bg-[var(--accent-lime)] text-[var(--accent-lime-ink)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Transfer
          </button>
        </div>
      </fieldset>
      ) : null}

      <div>
        <label htmlFor={amountId} className="block text-sm font-medium text-[var(--text-primary)]">
          Nominal (IDR)
        </label>
        <div className="mt-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 focus-within:ring-2 focus-within:ring-[var(--focus-ring)]">
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-[var(--text-secondary)]">Rp</span>
            <input
              id={amountId}
              name="amount"
              type="text"
              inputMode="numeric"
              autoFocus={variant === "modal"}
              value={numericAmount > 0 ? numericAmount.toLocaleString("id-ID") : ""}
              onChange={(e) => {
                setAmountRaw(e.target.value);
                if (errorMsg) setErrorMsg("");
                if (voiceError) setVoiceError("");
                if (inputNotice) setInputNotice("");
              }}
              placeholder="0"
              className="w-full min-h-[44px] bg-transparent text-2xl font-bold tabular-nums text-[var(--text-primary)] focus:outline-none"
              required
            />
          </div>
          {!isQuick || numericAmount > 0 ? (
            <p className="text-xs text-[var(--text-muted)] tabular-nums">Terbaca: {formattedPreview}</p>
          ) : null}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            disabled={voiceListening}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
          >
            <ReceiptIcon className="h-4 w-4" />
            Scan Struk
          </button>
          <button
            type="button"
            onClick={startVoice}
            aria-pressed={voiceListening}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
              voiceListening
                ? "border-[var(--negative)]/40 bg-[var(--negative-bg)] text-[var(--negative)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <MicIcon className="h-4 w-4" />
            {voiceListening ? "Berhenti" : "Input Suara"}
          </button>
        </div>
      </div>

      {voiceListening ? (
        <p
          role="status"
          className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--text-secondary)]"
        >
          <span className="text-[var(--text-primary)]">Mendengarkan…</span>{" "}
          {voiceInterim || 'sebutkan transaksi, misal "makan siang lima puluh ribu"'}
        </p>
      ) : null}

      {voiceError ? (
        <p
          role="alert"
          className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]"
        >
          {voiceError}
        </p>
      ) : null}

      {inputNotice ? (
        <p
          role="status"
          className="rounded-xl bg-[var(--positive-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--positive)]"
        >
          {inputNotice}
        </p>
      ) : null}

      {!hasWallets ? (
        <div className="rounded-xl bg-[var(--warning-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--warning)]">
          <p>Belum ada dompet. Buat dompet dulu sebelum mencatat transaksi.</p>
          {onCreateWallet ? (
            <button
              type="button"
              onClick={onCreateWallet}
              className="mt-2 inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--warning)] px-3 text-xs font-semibold text-[var(--warning-ink)]"
            >
              Buat Dompet
            </button>
          ) : null}
        </div>
      ) : isTransfer ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={walletIdField} className="block text-sm font-medium text-[var(--text-primary)]">
              Dari Dompet
            </label>
            <select
              id={walletIdField}
              value={effectiveWalletId}
              onChange={(e) => {
                const next = e.target.value;
                setWalletId(next);
                if (destinationWalletId === next) {
                  setToWalletId(wallets.find((wallet) => wallet.id !== next)?.id ?? "");
                }
                if (errorMsg) setErrorMsg("");
              }}
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
              required
            >
              {wallets.map((wallet) => (
                <option key={wallet.id} value={wallet.id}>
                  {walletOptionLabel(wallet)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={toWalletIdField} className="block text-sm font-medium text-[var(--text-primary)]">
              Ke Dompet
            </label>
            <select
              id={toWalletIdField}
              value={destinationWalletId}
              onChange={(e) => {
                setToWalletId(e.target.value);
                if (errorMsg) setErrorMsg("");
              }}
              className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
              required
            >
              {wallets
                .filter((wallet) => wallet.id !== effectiveWalletId)
                .map((wallet) => (
                  <option key={wallet.id} value={wallet.id}>
                    {walletOptionLabel(wallet)}
                  </option>
                ))}
            </select>
          </div>
          {!canTransfer ? (
            <p className="sm:col-span-2 text-xs font-medium text-[var(--warning)]">
              Butuh minimal dua dompet untuk melakukan transfer.
            </p>
          ) : null}
        </div>
      ) : isQuick && wallets.length === 1 ? null : (
        <div>
          <label htmlFor={walletIdField} className="block text-sm font-medium text-[var(--text-primary)]">
            Dompet
          </label>
          <select
            id={walletIdField}
            value={effectiveWalletId}
            onChange={(e) => {
              setWalletId(e.target.value);
              if (errorMsg) setErrorMsg("");
            }}
            className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
            required
          >
            {wallets.map((wallet) => (
              <option key={wallet.id} value={wallet.id}>
                {walletOptionLabel(wallet)}
              </option>
            ))}
          </select>
        </div>
      )}

      {!isTransfer ? (
        <div>
          <span className="block text-sm font-medium text-[var(--text-primary)]">
            Kategori {type === "income" ? "(opsional)" : ""}
          </span>
          {visibleCategories.length === 0 ? (
            <div className="mt-1.5">
              <p className="text-sm text-[var(--text-secondary)]">
                Belum ada kategori {type === "income" ? "pemasukan" : "pengeluaran"}. Buat sekarang
                tanpa meninggalkan formulir.
              </p>
              {isQuick && onOpenFull ? (
                <button
                  type="button"
                  onClick={onOpenFull}
                  className="mt-2 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  Buka Opsi lengkap
                </button>
              ) : null}
            </div>
          ) : (
            <div
              className={
                isQuick
                  ? "mt-2 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  : `mt-2 grid ${variant === "panel" ? "grid-cols-3" : "grid-cols-3 sm:grid-cols-4"} gap-2`
              }
            >
              {visibleCategories.map((cat) => {
                const selected = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(selected && type === "income" ? "" : cat.id)}
                    aria-pressed={selected}
                    className={`flex border font-medium transition-colors ${
                      isQuick
                        ? "min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs"
                        : "min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-center text-xs"
                    } ${
                      selected
                        ? "border-[var(--text-primary)] bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <CategoryGlyph icon={cat.icon} className="w-5 h-5" />
                    <span className={isQuick ? "whitespace-nowrap leading-tight" : "line-clamp-2 leading-tight"}>
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {!isQuick ? (
            <>
          <button
            type="button"
            onClick={() => {
              if (categoryCreatorOpen) {
                closeCategoryCreator();
              } else {
                openCategoryCreator();
              }
            }}
            aria-expanded={categoryCreatorOpen}
            aria-controls={categoryCreatorId}
            className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <PlusIcon className="h-4 w-4" />
            {categoryCreatorOpen ? "Batal buat kategori" : "Buat kategori baru"}
          </button>

          {categoryNotice ? (
            <p role="status" className="mt-1.5 text-xs font-medium text-[var(--positive)]">
              {categoryNotice}
            </p>
          ) : null}

          {categoryCreatorOpen ? (
            <div
              id={categoryCreatorId}
              role="group"
              aria-label={`Buat kategori ${categoryKind === "income" ? "pemasukan" : "pengeluaran"}`}
              className="mt-2 space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 p-3"
            >
              <CategoryPresetChips
                kind={categoryKind}
                categories={categories}
                onPick={(preset) => {
                  setNewCategoryName(preset.name);
                  setNewCategoryIcon(preset.icon);
                  setNewCategoryColor(preset.color);
                  setCategoryError("");
                }}
              />

              <div>
                <label
                  htmlFor={newCategoryNameId}
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Nama kategori
                </label>
                <input
                  id={newCategoryNameId}
                  type="text"
                  maxLength={40}
                  autoFocus
                  value={newCategoryName}
                  onChange={(e) => {
                    setNewCategoryName(e.target.value);
                    if (categoryError) setCategoryError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleCreateCategory();
                    }
                  }}
                  placeholder={categoryKind === "income" ? "Contoh: Gaji" : "Contoh: Kebutuhan Dapur"}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[var(--text-secondary)]">Ikon</span>
                <div className="mt-1.5 grid grid-cols-5 gap-1.5 sm:grid-cols-7">
                  {CATEGORY_ICON_OPTIONS.map((option) => {
                    const selected = newCategoryIcon === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => setNewCategoryIcon(option.key)}
                        aria-label={option.label}
                        aria-pressed={selected}
                        className={`flex min-h-[44px] items-center justify-center rounded-lg border transition-colors ${
                          selected
                            ? "border-[var(--text-primary)] bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <CategoryGlyph icon={option.key} className="h-5 w-5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[var(--text-secondary)]">Warna</span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {CATEGORY_COLOR_OPTIONS.map((hex) => {
                    const selected = newCategoryColor === hex;
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setNewCategoryColor(hex)}
                        aria-label={`Warna ${hex}`}
                        aria-pressed={selected}
                        className={`h-11 w-11 rounded-full border-2 transition-transform ${
                          selected ? "scale-95 border-[var(--text-primary)]" : "border-transparent"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                  <label className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)]">
                    <span className="sr-only">Pilih warna khusus</span>
                    <input
                      type="color"
                      value={newCategoryColor}
                      onChange={(e) => setNewCategoryColor(e.target.value)}
                      className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
                    />
                  </label>
                </div>
              </div>

              {categoryError ? (
                <p role="alert" className="text-sm font-medium text-[var(--negative)]">
                  {categoryError}
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => void handleCreateCategory()}
                disabled={categorySaving}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--accent-lime)] px-3 text-sm font-semibold text-[var(--accent-lime-ink)] transition-colors hover:bg-[var(--accent-lime-hover)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {categorySaving ? "Menyimpan..." : "Simpan kategori"}
              </button>
            </div>
          ) : null}
            </>
          ) : null}
        </div>
      ) : null}

      {!isQuick ? (
      <div>
        <label htmlFor={dateId} className="block text-sm font-medium text-[var(--text-primary)]">
          Tanggal
        </label>
        <input
          id={dateId}
          name="occurred_at"
          type="date"
          value={occurredAt}
          onChange={(e) => setOccurredAt(e.target.value)}
          className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
          required
        />
      </div>
      ) : null}

      {showNote ? (
        <div>
          <label htmlFor={noteId} className="block text-sm font-medium text-[var(--text-primary)]">
            Catatan (opsional)
          </label>
          <input
            id={noteId}
            name="note"
            type="text"
            maxLength={160}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              if (voiceError) setVoiceError("");
              if (inputNotice) setInputNotice("");
            }}
            placeholder={isTransfer ? "Contoh: Pindah dana ke rekening bersama" : "Contoh: Belanja bahan masakan mingguan"}
            className="mt-1.5 w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 text-[var(--text-primary)]"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setQuickNoteOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--positive)] hover:underline"
        >
          <PlusIcon className="h-4 w-4" />
          Tambah catatan
        </button>
      )}

      {errorMsg ? (
        <p role="alert" className="rounded-xl bg-[var(--negative-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--negative)]">
          {errorMsg}
        </p>
      ) : null}

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
        {editingTransaction ? (
          <button
            type="button"
            onClick={() => {
              setErrorMsg("");
              setDeleteConfirmOpen(true);
            }}
            disabled={deleting || submitting}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[var(--negative)]/40 bg-[var(--negative-bg)] px-4 text-sm font-semibold text-[var(--negative)] hover:opacity-90 disabled:opacity-60"
          >
            {deleting ? "Menghapus..." : "Hapus"}
          </button>
        ) : null}
        <button
          type="submit"
          disabled={
            submitting || deleting || voiceListening || !hasWallets || (isTransfer && !canTransfer)
          }
          className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[var(--accent-lime)] px-5 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] disabled:opacity-60"
        >
          {submitting
            ? "Menyimpan..."
            : editingTransaction
              ? "Simpan Perubahan"
              : isTransfer
                ? "Simpan Transfer"
                : isQuick
                  ? "Simpan Pengeluaran"
                  : "Simpan Transaksi"}
        </button>
      </div>
    </form>
    {scannerOpen ? (
      <ReceiptScannerDialog
        open
        onClose={() => setScannerOpen(false)}
        onResult={handleReceiptResult}
      />
    ) : null}
    {editingTransaction ? (
      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
        title="Hapus Transaksi"
        confirmLabel="Ya, Hapus Transaksi"
        pendingLabel="Menghapus..."
        pending={deleting}
        error={errorMsg}
        description="Transaksi ini akan dihapus permanen dari anggaran bersama."
      />
    ) : null}
  </>
);
}
