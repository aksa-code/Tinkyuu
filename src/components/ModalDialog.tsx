"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/Icons";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  size?: "md" | "lg";
}

export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = "md",
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pointerDownOutsideRef = useRef(false);
  const [debugInfo, setDebugInfo] = useState("");
  const mounted = typeof document !== "undefined";
  const debugEnabled =
    open && typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("debug") === "1"
      : false;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog || !debugEnabled) return;

    const updateDebug = () => {
      const rect = dialog.getBoundingClientRect();
      const vh = window.visualViewport?.height ?? 0;
      const offsetTop = window.visualViewport?.offsetTop ?? 0;
      setDebugInfo(
        [
          `innerH:${window.innerHeight}`,
          `vvH:${Math.round(vh)}`,
          `vvTop:${Math.round(offsetTop)}`,
          `top:${Math.round(rect.top)}`,
          `bottom:${Math.round(rect.bottom)}`,
        ].join(" ")
      );
    };

    const frame = window.requestAnimationFrame(updateDebug);
    window.visualViewport?.addEventListener("resize", updateDebug);
    window.visualViewport?.addEventListener("scroll", updateDebug);
    window.addEventListener("resize", updateDebug);

    return () => {
      window.cancelAnimationFrame(frame);
      window.visualViewport?.removeEventListener("resize", updateDebug);
      window.visualViewport?.removeEventListener("scroll", updateDebug);
      window.removeEventListener("resize", updateDebug);
    };
  }, [open, debugEnabled]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [onClose]);

  // Fallback for browsers without native dialog[closedby="any"] support (e.g. Safari).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownOutsideRef.current = isOutside(e);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pointerDownOutsideRef.current && isOutside(e)) {
        dialog.close();
      }
      pointerDownOutsideRef.current = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const dialogProps = {
    closedby: "any",
  } as React.DialogHTMLAttributes<HTMLDialogElement>;

  const widthClass =
    size === "lg" ? "sm:w-[min(100%-24px,760px)]" : "sm:w-[min(100%-24px,480px)]";
  const dialogClassName =
    `fixed inset-x-0 bottom-0 top-auto m-0 mx-0 mb-0 mt-auto flex h-auto max-h-[calc(100vh-0.5rem)] w-full max-w-none flex-col overflow-hidden rounded-t-2xl rounded-b-none border border-x-0 border-b-0 border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] shadow-xl backdrop:bg-black/55 supports-[height:100dvh]:max-h-[calc(100dvh-0.5rem)] sm:inset-0 sm:m-auto sm:mx-auto sm:my-auto sm:h-auto sm:max-h-[90vh] sm:w-[min(100%-24px,480px)] sm:rounded-2xl sm:border sm:border-b sm:border-x ${widthClass} sm:supports-[height:100dvh]:max-h-[90dvh]`;

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <>
      {open && debugEnabled ? (
        <div className="pointer-events-none fixed left-2 top-2 z-[2147483647] max-w-[calc(100vw-1rem)] rounded bg-black/80 px-2 py-1 text-[10px] leading-tight text-white">
          {debugInfo || "debug..."}
        </div>
      ) : null}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        {...dialogProps}
        className={dialogClassName}
      >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
        <div className="min-w-0 break-words">
          <h2 id={titleId} className="text-lg font-bold tracking-tight">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{subtitle}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label={`Tutup dialog ${title}`}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <CloseIcon className="w-5 h-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-5">
        {children}
      </div>
      </dialog>
    </>,
    document.body
  );
}
