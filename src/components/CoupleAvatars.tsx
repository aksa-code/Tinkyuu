"use client";

import Image from "next/image";
import React from "react";

interface CoupleAvatarsProps {
  avatarA: string | null;
  avatarB: string | null;
  onOpenProfileSettings: () => void;
}

function AvatarSlot({ src, label }: { src: string | null; label: string }) {
  if (src) {
    return (
      <Image
        src={src}
        alt={label}
        width={40}
        height={40}
        unoptimized
        className="h-10 w-10 rounded-full border-2 border-[var(--bg-surface)] object-cover bg-[var(--bg-subtle)]"
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--bg-surface)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="8.5" r="3.5" />
        <path d="M5 19.5c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function CoupleAvatars({
  avatarA,
  avatarB,
  onOpenProfileSettings,
}: CoupleAvatarsProps) {
  return (
    <button
      type="button"
      onClick={onOpenProfileSettings}
      aria-label="Atur foto profil berdua di pengaturan"
      title="Atur foto profil berdua"
      className="inline-flex min-h-[44px] items-center rounded-full p-0.5 hover:bg-[var(--bg-hover)] transition-colors"
    >
      <span className="flex items-center -space-x-2.5">
        <AvatarSlot src={avatarA} label="Foto profil satu" />
        <AvatarSlot src={avatarB} label="Foto profil dua" />
      </span>
    </button>
  );
}
