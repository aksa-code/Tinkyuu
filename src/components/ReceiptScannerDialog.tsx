"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CameraIcon, ReceiptIcon, UploadIcon } from "@/components/Icons";
import { ModalDialog } from "@/components/ModalDialog";
import { formatDisplayDate, formatIDR } from "@/lib/format";
import { parseReceiptText, type ReceiptScanResult } from "@/lib/receipt";

interface ReceiptScannerDialogProps {
  open: boolean;
  onClose: () => void;
  onResult: (result: ReceiptScanResult) => void;
}

type ScannerPhase = "idle" | "preparing" | "reading" | "done" | "error";

type OcrWorker = {
  recognize: (image: HTMLCanvasElement | File) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<unknown>;
};

const MAX_FILE_BYTES = 12 * 1024 * 1024;
const MAX_IMAGE_SIDE = 1600;

async function prepareImage(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));

    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return canvas;

    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    for (let index = 0; index < pixels.length; index += 4) {
      const gray = pixels[index] * 0.299 + pixels[index + 1] * 0.587 + pixels[index + 2] * 0.114;
      const boosted = Math.max(0, Math.min(255, (gray - 128) * 1.28 + 128));
      pixels[index] = boosted;
      pixels[index + 1] = boosted;
      pixels[index + 2] = boosted;
    }
    context.putImageData(imageData, 0, 0);

    return canvas;
  } finally {
    bitmap.close();
  }
}

function statusLabel(status: string): string {
  if (status.includes("recognizing")) return "Membaca teks struk";
  if (status.includes("language")) return "Menyiapkan bahasa Indonesia";
  if (status.includes("core") || status.includes("initializing")) {
    return "Menyiapkan pembaca struk";
  }
  return "Memuat pembaca struk";
}

export function ReceiptScannerDialog({
  open,
  onClose,
  onResult,
}: ReceiptScannerDialogProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<OcrWorker | null>(null);
  const workerPromiseRef = useRef<Promise<OcrWorker> | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const activeRef = useRef(true);

  const [phase, setPhase] = useState<ScannerPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<ReceiptScanResult | null>(null);
  const [error, setError] = useState("");

  const busy = phase === "preparing" || phase === "reading";

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      void workerRef.current?.terminate();
      workerRef.current = null;
      workerPromiseRef.current = null;
    };
  }, []);

  const getWorker = useCallback(async () => {
    if (workerRef.current) return workerRef.current;
    if (!workerPromiseRef.current) {
      workerPromiseRef.current = (async () => {
        const { createWorker } = await import("tesseract.js");
        const worker = await createWorker("ind", 1, {
          workerPath: "/tesseract/worker.min.js",
          corePath: "/tesseract/tesseract-core-lstm.wasm.js",
          langPath: "/tesseract/lang",
          logger: (message) => {
            if (!activeRef.current) return;
            setStatusText(statusLabel(message.status));
            setProgress(message.progress);
          },
        });
        const typedWorker = worker as OcrWorker;
        workerRef.current = typedWorker;
        return typedWorker;
      })().catch((error: unknown) => {
        workerPromiseRef.current = null;
        throw error;
      });
    }
    return workerPromiseRef.current;
  }, []);

  const processFile = async (file: File) => {
    setError("");
    setResult(null);
    setProgress(0);

    if (!file.type.startsWith("image/")) {
      setError("Pilih file foto struk, bukan dokumen lain.");
      setPhase("error");
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError("Ukuran foto terlalu besar. Gunakan foto di bawah 12 MB.");
      setPhase("error");
      return;
    }

    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreviewUrl(url);
    setPhase("preparing");
    setStatusText("Menyiapkan foto struk");

    try {
      let image: HTMLCanvasElement | File = file;
      try {
        image = await prepareImage(file);
      } catch {
        image = file;
      }

      if (!activeRef.current) return;
      setPhase("reading");
      setStatusText("Membaca teks struk");

      const worker = await getWorker();
      if (!activeRef.current) return;

      const { data } = await worker.recognize(image);
      if (!activeRef.current) return;

      const parsed = parseReceiptText(data.text);
      setResult(parsed);
      setProgress(1);
      setPhase("done");
      setStatusText("Struk selesai dibaca");
    } catch {
      if (!activeRef.current) return;
      setPhase("error");
      setError(
        "Struk belum bisa dibaca. Coba foto yang lebih terang dan tegak, atau isi transaksi manual."
      );
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.currentTarget.value = "";
    if (file) void processFile(file);
  };

  const applyResult = () => {
    if (!result) return;
    onResult(result);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Scan Struk Belanja"
      subtitle="Foto struk, lalu periksa total dan tanggal sebelum masuk ke catatan."
    >
      <div className="space-y-4">
        <div className="relative grid min-h-44 place-items-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">
          {previewUrl ? (
            <Image
              src={previewUrl}
              alt="Pratinjau foto struk"
              width={900}
              height={1200}
              unoptimized
              className="h-44 w-full object-contain sm:h-56"
            />
          ) : (
            <div className="px-6 py-8 text-center">
              <ReceiptIcon className="mx-auto h-10 w-10 text-[var(--text-secondary)]" />
              <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                Foto struk tampil di sini
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Ambil foto tegak dengan cahaya cukup agar total mudah terbaca.
              </p>
            </div>
          )}

          {busy ? (
            <div className="absolute inset-0 grid place-items-center bg-black/55 p-4 text-center text-sm font-semibold text-white">
              <div className="w-full max-w-xs">
                <p>{statusText || "Membaca struk..."}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-[var(--accent-lime)] transition-[width]"
                    style={{ width: `${Math.max(4, Math.round(progress * 100))}%` }}
                  />
                </div>
                <p className="mt-2 text-xs font-medium text-white/80">
                  {Math.round(progress * 100)}%
                </p>
              </div>
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={busy}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--accent-lime)] px-4 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)] disabled:opacity-60"
          >
            <CameraIcon className="h-4 w-4" />
            {busy ? "Membaca..." : "Ambil Foto Struk"}
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            disabled={busy}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-60"
          >
            <UploadIcon className="h-4 w-4" />
            Pilih dari Galeri
          </button>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            disabled={busy}
            onChange={handleFileChange}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            disabled={busy}
            onChange={handleFileChange}
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-[var(--warning-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--warning)]"
          >
            {error}
          </p>
        ) : null}

        {result ? (
          <section
            aria-label="Hasil baca struk"
            className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                <ReceiptIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text-primary)]">Hasil baca struk</p>
                <p className="truncate text-xs text-[var(--text-secondary)]">
                  {result.merchant ?? "Nama toko tidak terbaca"}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-[var(--text-muted)]">Total</dt>
                <dd className="mt-0.5 font-bold tabular-nums text-[var(--text-primary)]">
                  {result.amount !== undefined ? formatIDR(result.amount) : "Belum terbaca"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--text-muted)]">Tanggal</dt>
                <dd className="mt-0.5 font-semibold text-[var(--text-primary)]">
                  {result.date ? formatDisplayDate(result.date) : "Hari ini"}
                </dd>
              </div>
            </dl>

            {result.amount === undefined ? (
              <p className="rounded-xl bg-[var(--warning-bg)] px-3 py-2 text-xs font-medium text-[var(--warning)]">
                Nominal total belum terbaca. Setelah hasil dipakai, isi nominal secara manual.
              </p>
            ) : null}

            <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-[var(--text-secondary)]">
                Lihat teks yang terbaca
              </summary>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words px-3 pb-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                {result.rawText || "Tidak ada teks yang terbaca."}
              </pre>
            </details>

            <button
              type="button"
              onClick={applyResult}
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--accent-lime)] px-4 text-sm font-semibold text-[var(--accent-lime-ink)] hover:bg-[var(--accent-lime-hover)]"
            >
              Gunakan Hasil
            </button>
          </section>
        ) : null}

        <p className="text-xs text-[var(--text-muted)]">
          Foto dan teks diproses di perangkat ini. Tidak ada foto struk yang dikirim ke server.
        </p>
      </div>
    </ModalDialog>
  );
}
